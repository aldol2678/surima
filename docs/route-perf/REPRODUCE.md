# 길찾기 비교 재현

[기획과 14개 인수 조건](https://github.com/aldol2678/surima/pull/94)에서 지정한 A 범위다. 저장소의 [빌드 안내](../BUILD.md)를 함께 본다. 작업 경로를 짧게 잡고 Node 24.24.0, Rust 1.99.1과 wasm32-unknown-unknown 타깃을 준비한다. 브라우저 검사는 Playwright 1.62.1과 Chromium headless shell 151.0.7922.34를 사용했다. 측정 장비는 Windows 10 x64 19044, i5-12400F, 전원 고성능, LE다.

## 버전과 기존 검사

구현 PR의 깨끗한 체크아웃에서 실행한다. 아래 예시는 Bash 기준이다. 출력 폴더는 새로 만든다. 패킷 파일은 임시 경로에만 푼다.

```sh
BASE=0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad
PREV=4dfa08a1bb7e7bbd80ae532bc4fa3b5c22fa6520
DOC=c6749b5470ccf3c7386ff98e04b2cd9455a1b669
TMP="$(mktemp -d)"
git fetch origin refs/heads/docs/surima-abc-a-route
git archive "$DOC" docs/codex-route | tar -xf - -C "$TMP"
P="$TMP/docs/codex-route"
git worktree add --detach "$TMP/baseline" "$BASE"
git worktree add --detach "$TMP/previous" "$PREV"
OUT="$TMP/results"
mkdir "$OUT"
for DIR in "$TMP/baseline" "$PWD"; do
  (cd "$DIR" && {
    git status --short --branch
    npm ci
    npm run check
    node docs/route.test.mts
    node docs/world.test.mts
    node docs/sense-map.test.mts
    node docs/field.test.mts
    npm run scripts
    node rust-core/build.mts --check
    git diff --check
    git status --short --branch
  })
done
(cd "$TMP/baseline" && node "$P/probe.mjs") > "$OUT/base.json"
node "$P/probe.mjs" > "$OUT/candidate.json"
diff -u "$P/reference.json" "$OUT/base.json"
diff -u "$P/reference.json" "$OUT/candidate.json"
node docs/route-survey.test.mts
node "$P/check.mjs" docs/route-perf/result.json
```

Windows GNU 도구 모음은 소스 위치를 역슬래시로 기록한다. 기본 빌드에서는 기준판부터 WASM이 261,816바이트로 달랐다. 두 작업 트리의 루트에서 각각 다음 옵션을 주어 컴파일러가 저장소와 같은 위치 문자열을 기록하게 했다. 빌드 결과와 검사기는 편집하지 않는다.

```powershell
$env:RUSTFLAGS = ((Get-ChildItem rust-core/src/*.rs | ForEach-Object {
  "--remap-path-prefix=src\$($_.Name)=src/$($_.Name)"
}) -join ' ')
node rust-core/build.mts --check
```

## 정합성과 시간

```sh
T=tools/route-perf
node "$T/compare.mjs" "$TMP/baseline" > "$OUT/comparison.json"
node "$T/compare.mjs" "$TMP/previous" > "$OUT/comparison-previous.json"
diff -u "$OUT/comparison.json" "$OUT/comparison-previous.json"
node "$T/workload.mjs" "$TMP/previous" > "$OUT/workload.json"
node --expose-gc "$T/retention.mjs" > "$OUT/retention.json"
node "$T/bench.mjs" "$TMP/previous" "$OUT/previous" ten 30
node "$T/summary.mjs" "$OUT/previous" --ten-only > "$OUT/previous/summary.json"
node "$T/bench.mjs" "$TMP/baseline" "$OUT" area,world 30
node "$T/bench.mjs" "$TMP/baseline" "$OUT" ten 20
```

- `compare`는 각 체크아웃의 소스를 별도 프로세스에서 읽는다. 전체 Float32 비용 바이트, 도달 여부, 보정 지점, 거리장과 순서가 있는 점 목록의 SHA-256, 거리와 0·6·10·14m 및 종점 너머 안내점을 비교한다. 불일치 시 첫 칸 또는 출발·도착·시드를 오류로 남긴다. 일치한 결과는 한 벌만 보관한다.
- `area`는 Node 단위 검사의 첫 구역, `world`는 골짜기를 연 Node 월드다. 둘 다 선돌 터를 목적지로 쓴다. 원래 시간 제한은 `docs/route.test.mts`의 두 단언으로 판정한다. 확대 배치는 별도 실험이다.
- `ten`은 x축으로 800m씩 옮긴 10개 월드다. 하나의 3,692×345 격자를 조사하며 x를 지역 좌표로 환산해 원래 edge와 장애물 인덱스를 사용한다. 도로와 장애물 좌표는 실제로 옮긴다. 원점 고정 마을 가중치 한 식만 양쪽 테스트 모듈에서 동일하게 지역 좌표로 계산한다. 각 복제본을 무수정 1배 월드와 바이트 대조한다. 317,400칸과 빈 간격 956,340칸을 분리한다. 시간과 메모리는 빈 간격을 포함한다.
- 통로는 조사 뒤 복사한 격자에서 z=1인 마을 행의 바깥 통행 칸을 잇는다. `connect_ms`에 복사와 연결을 포함한다. `path_ms`는 첫 호출 시간이고 `complete_path_ms`는 도착까지 필요한 호출 시간의 합이다. 두 대조군은 첫 호출이 2,000칸에서 끝나므로 같은 거리장에서 한 번 더 호출한다. 후보는 첫 호출로 도착해야 한다. 5번째 통로 한 칸을 닫아서 양방향 단절도 확인한다.
- 이 배치에서는 두 방향 모두 종전의 이음점이 직선 위에 있다. 첫 구간과 다음 구간의 중복점 하나만 빼고 길이를 순서대로 다시 더한다. `compare`는 대조군의 2,000 한도만 전체 칸 수로 바꾼 별도 시험 모듈과 이 결과를 먼저 대조한다. 그 다음 후보의 모든 점, 길이, 이음점 전후 안내, 거리장을 비교한다. 시간 측정에는 이 시험 모듈을 사용하지 않는다. 굽이에서 2,000번째 점을 지나는 경우는 `docs/route-survey.test.mts`에서 따로 검사한다.
- `workload`는 별도 프로세스에서 `Ground.edge` 안의 `Math.hypot` 호출만 센다. `survey_thread_cpu_ms`는 첫 조사와 반복 조사 각각의 벽시계 바깥에서 잰 Node 주 스레드 사용자·시스템 시간 합이다. Windows에서 계측 단위가 거칠고 다른 스레드의 작업은 빠진다. 벽시계와의 차이만으로 특정 지연 원인을 판정하지 않는다.
- 표본마다 Node 프로세스를 새로 시작한다. 첫 조사를 기록한 후 세 번 더 예열하고 한 번 기록한다. 실행 순서는 홀수 AB, 짝수 BA다. A는 기준판, B는 후보판이다. 중앙값은 가운데 두 값의 평균, p95는 정렬한 뒤 올림(0.95 × 표본 수)번째 값이다. `heap_delta`는 요청 전후 JS 힙 바이트 차이라 수집 시점에 따라 음수가 될 수 있다.
- `*-profile.jsonl`은 별도 프로세스에서 함수 본문에 계측을 넣은 단계별 자료다. 타이머 비용이 들어가므로 최종 시간과 합산하지 않는다. `segments_checked`는 격자 도로 판정에서 실행한 실제 선분 거리 계산 횟수다. 준비 중 나무를 배치하는 연산은 `solids_ms`에 속한다. `edge_calls`는 빈 간격에서 바로 돌아오는 호출도 센다. 깨끗한 측정 행에는 결과 지문을 확인한 뒤 같은 조건의 연산 횟수를 연결한다.

## 로컬 브라우저

두 체크아웃의 `docs/invasion.bot.js`에서 Playwright를 찾을 수 있어야 한다. 예를 들어 각 체크아웃에서 `npm ci`와 생성물 검사 후 `npm install --no-save --package-lock=false playwright@1.62.1`을 실행하고 `npx playwright install --only-shell chromium`으로 브라우저를 준비할 수 있다.

```sh
node "$T/browser.mjs" "$TMP/baseline" "$OUT" ui
node "$T/browser.mjs" "$TMP/baseline" "$OUT" bench
node "$T/invalidation.mjs" > "$OUT/invalidation.json"
node "$T/summary.mjs" "$OUT" > "$OUT/summary.json"
node docs/map.e2e.mts
node docs/sense-map.e2e.mts
```

- `ui`는 로컬 HTTP의 본편에서 입력 크기별로 새 컨텍스트를 연다. 시험 도우미로 필드를 시작하고 덤불여우 의뢰를 수락한다. PC의 M과 마우스, 터치 모의의 미니맵과 탭으로 의뢰 길 찾기, 장비 상점, 깃발 뽑기, 잠긴 숲, 열린 숲, 다시 잠근 숲을 확인한다. 실험일지 완료 여부만 테스트 저장에서 바꾸며 게임 프레임이 잠금을 갱신한다. 실제 기기와 일지 전체 진행은 이 시험 범위 밖이다.
- `bench`는 1280×720에서 새 Chromium을 매번 열고 필드 진입 후 최초 지정, 세 번 연습한 뒤 재지정, 숲 해제, 재잠금, 골짜기 개방을 따로 잰다. 고정된 게임 시계 대신 브라우저의 원래 고해상도 시계를 읽는다. `go_ms`는 캐시 확인을 포함한 지도 요청 시간이다. 브라우저의 메모리 값은 정밀도가 제한된다. 별도로 계측한 숲 월드와 브라우저 비용 배열의 SHA-256을 대조한다.
- `summary`는 쌍 수, 순서, 리비전, 지문, 연산 횟수 및 A12를 확인한다. `--ten-only`는 직전판과 10배 전용 재측정을 집계할 때만 쓴다. A12는 최초 기준판과의 AREA 비교에서 판정한다. 이후 증빙 커밋으로 재실행하면 revision은 달라진다. 시간은 장비와 부하에 따라 달라진다.

## 제출 직전 기준판 호환성

최초 측정 후에 갱신된 기준판은 별도 작업 트리에서 검증했다. 위와 같이 각 트리에서 Playwright를 사용할 수 있도록 준비하고, Windows에서는 같은 Rust 경로 치환 옵션을 적용한다.

```sh
LATEST=ff396eef3d30da89a66e777d18dafffa78b0b9c5
BUILD=cc40cbf193938f69f82acb9a20c58c721b88e89b
git worktree add --detach "$TMP/latest" "$LATEST"
git worktree add --detach "$TMP/applied" "$LATEST"
git diff "$BASE" "$BUILD" -- src docs/route-survey.test.mts docs/sense-map.e2e.mts > "$TMP/source.patch"
TREE=$(git merge-tree --write-tree "$LATEST" "$BUILD")
git -C "$TMP/applied" apply "$TMP/source.patch"
mkdir -p "$TMP/applied/tools"
cp -R tools/route-perf "$TMP/applied/tools/"
(
  cd "$TMP/applied" || exit 1
  npm ci && npm run check && npm run scripts
  test "$(git hash-object index.html)" = "$(git rev-parse "$TREE:index.html")" || exit 1
  node rust-core/build.mts --check
  for n in route route-survey world sense-map field; do node "docs/$n.test.mts" || exit 1; done
  node "$P/probe.mjs" > "$OUT/latest.json"
  diff -u "$P/reference.json" "$OUT/latest.json"
  node tools/route-perf/compare.mjs "$TMP/latest" > "$OUT/latest-comparison.json"
  diff -u "$OUT/comparison.json" "$OUT/latest-comparison.json"
  node docs/map.e2e.mts
  node docs/sense-map.e2e.mts
  node tools/route-perf/invalidation.mjs
  node tools/route-perf/browser.mjs "$TMP/latest" "$OUT/latest-ui" ui
  git diff --check
)
```
