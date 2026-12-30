# 수리마 필드 W1 검수

[#82 인계 패킷](https://github.com/aldol2678/surima/tree/53cb9de8ab200dfc1e34cc20ef2d2797803ffef4/docs/world-expansion) · [구현 Draft #83](https://github.com/aldol2678/surima/pull/83) · [빌드·복구](../BUILD.md)

[기준·빌드·기존 규칙과 시간 초과 분석](RULES.md) · [브라우저 회귀](REGRESSION.md) · [화면 비교](SCREENS.md) · [주문·음향·장애와 복구](ASSETS.md) · [예비 검수와 수정 내역](evidence/preflight/README.md)

## 재현 환경

비교 기준은 #81 이후 필드 `0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad`이다. 원격 브랜치 이름은 `ark/title-save-preview-1226`이다. 패킷은 별도로 읽었다. 운영 리비전과 HTML의 SHA-256을 확인한 뒤 해당 커밋을 로컬 HTTP에서 재생한다. 원격 사이트를 대상으로 부하를 걸거나 실제 이용자 저장을 읽지 않는다.

Node 24.22.3, npm 11.19.1, Rust 1.99.1과 `wasm32-unknown-unknown`, Playwright 1.62.1, Chromium 156.0.8078.79를 사용한다. Playwright는 기존 시험처럼 별도 설치한다. 저장소 루트에서 실행한다. 아래는 Linux와 Xvfb, Mesa llvmpipe를 사용하는 예다.

```sh
set -eu
export BASE="$(mktemp -d)/field"
git worktree add --detach "$BASE" 0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad
npm ci
npm run check
npm run scripts
node rust-core/build.mts --check
npm run build:web
node docs/w1-qa/build.mjs
for f in docs/*.test.js docs/*.test.mts; do
  node "$f" || echo "FAIL $f"
done

export RESULTS="$(mktemp -d)"
export QA_CHROMIUM=/usr/bin/chromium QA_GL=mesa LIBGL_ALWAYS_SOFTWARE=1 LP_NUM_THREADS=4
export F06_CHROMIUM="$QA_CHROMIUM" CHROME="$QA_CHROMIUM"
# Playwright가 로컬에 없으면 별도 경로에 설치한다.
npm install --prefix "$RESULTS/browser" playwright@1.62.1
export NODE_PATH="$RESULTS/browser/node_modules"
w1_browser() { xvfb-run -a -s "-screen 0 1600x1200x24 -nolisten tcp" node "$@"; }
```

`QA_GL=mesa`는 Playwright의 화면이 있는 브라우저를 별도의 가상 디스플레이에서 실행한다. `QA_GL`을 생략하면 기본 시험은 헤드리스 SwiftShader로 실행된다. 두 렌더러의 수치를 섞지 않는다.

## 회귀와 장애 주입

```sh
for t in title-field.js title-modes.js title-renewal.js sheets.e2e.js m45-field.e2e.cjs; do
  w1_browser --require ./docs/w1-qa/chromium.cjs "docs/$t"
done
git show 29eb71e699224351cfbeb2d830297e1b8de5c913:index.html > "$RESULTS/legacy.html"
w1_browser --require ./docs/w1-qa/chromium.cjs docs/title-transfer.js "$RESULTS/legacy.html" index.html

for t in combat race recovery audio optional profiles tower transfer; do
  w1_browser "docs/w1-qa/$t.mjs"
done
CASES=single,web VARIANTS=normal,failed,lab,denied,throw w1_browser docs/w1-qa/pointer.mjs
w1_browser docs/w1-qa/returns.mjs
mkdir -p "$RESULTS/sheets"
w1_browser --require ./docs/w1-qa/web-suite.cjs docs/sheets.e2e.js "$RESULTS/sheets"
w1_browser --require ./docs/w1-qa/web-suite.cjs docs/m45-field.e2e.cjs
```

- `chromium.cjs`는 기존 시험의 브라우저 실행 옵션만 통일한다. 단일 HTML을 주입하는 기존 타이틀 시험은 그대로 둔다. `web-suite.cjs`는 추가 검사용으로 기존 봇의 서버를 `dist/web` 전용 HTTP 서버로 연결한다.
- `transfer.mjs`는 빈 프로필의 서로 다른 로컬 포트 세 개를 이용해 운영판 → 웹 → 운영판의 WS1 이전을 확인한다. `pointer.mjs`는 실제 시계에서 클릭 직후의 사용자 활성화, 잠금, 해제와 거부 시 Esc 일시정지를 기록한다.
- `profiles.mjs`는 PC 1280×720, 터치 390×844(DPR 3), 320×568, 844×390에서 같은 첫 단추를 두 번 누르고 이동한다. PC와 390 화면은 6서클 시험 캐릭터로 장비와 룬을 장착하고, 공방 기록을 저장한 뒤 종료와 재접속까지 확인한다. 캡처와 게임 규칙 검사에는 기존 봇의 고정 틱을 쓴다.
- `combat.mjs`는 같은 게임 틱에 불꽃을 시전한다. 원본, 웹 사본, 웹 사본에 404·MIME·손상·시간 초과를 넣은 경우의 마력, 피해, 경고선을 대조한다. `race.mjs`는 교체 전 키의 응답을 보류한 채 장착과 장면을 바꾼다.
- `optional.mjs`는 해시와 MIME이 유효한 손상 이미지, 잘못 캐시된 응답, 선택 아이콘과 음향의 실패를 한 번에 검사한다. `tower.mjs`는 1층, 6층, 귀환, 복귀 후 이동 때 카메라와 플레이어 상태를 관찰한다.
- `recovery.mjs`는 필수 WASM 실패와 재시도를 실제 소켓으로 검증한다. 두 번째 시험 버전은 시트 하나의 WebP 확장 청크만 바꿔 같은 픽셀과 다른 해시를 갖는다. 로컬 교체용 출력에서 구버전 탭의 미수신 시트를 요청하고, 단일 HTML로 복구한 뒤 새 버전 탭에서도 지연 요청한다.
- `audio.mjs`는 실제 사용자 동작으로 열린 AudioContext와 실제 HTTP를 이용한다. 일반 Playwright의 포커스 강제 설정이 탭 전환을 가리므로 이 시험만 빈 일회용 프로필에 `noDefaults`로 연결한다. 백그라운드 전환은 Chromium이 보낸 이벤트로 확인한다. 소리의 음질은 판정하지 않는다.

## 로딩 계측

```sh
N=20 OUT="$RESULTS/load.jsonl" w1_browser docs/w1-qa/bench.mjs
N=20 POLICY=no-store ENCODING=zstd OUT="$RESULTS/no-store.jsonl" w1_browser docs/w1-qa/bench.mjs
N=20 OUT="$RESULTS/route.jsonl" w1_browser docs/w1-qa/endurance.mjs
git worktree remove "$BASE"
```

- A는 필드 기준, B는 `dist/web`이다. 두 빌드 모두 루프백 HTTP에서 HTML과 WASM을 gzip 6으로 압축하고 이미 압축된 자산은 그대로 제공한다. 기본 시험에서는 두 HTML 모두 ETag 재검증, 해시 파일만 1년 immutable이다. 운영 응답의 `no-store` 및 zstd와 분리한 통제 비교다. `POLICY=no-store`는 양쪽 HTML에 같은 캐시 금지 조건을 적용한다. 이때 `ENCODING=zstd`로 HTML과 WASM을 로컬 zstd 레벨 3으로 압축한다.
- 브라우저 CDP에 하향 10 Mbps, 상향 3 Mbps, 지연 80 ms를 지정한다. 첫 이동 시험은 오디오 켠 기본 화질, DPR 1, 시드 11, 실제 브라우저 시계와 렌더 루프를 사용한다. PC와 터치 각각 새 모험과 이어하기를 분리한다. 이어하기는 공방 석재 42와 여정 기록이 든 동일한 테스트 저장이다. 첫 방문은 새 프로필, 재방문은 그 프로필의 HTTP 캐시를 유지하고 시험 저장만 원래대로 돌린다. 홀수 회차 AB, 짝수 회차 BA 순서다.
- `addInitScript`로 두 빌드에 같은 관찰 코드를 넣는다. 첫 화면은 FCP다. `physReady`와 버튼 활성화는 같은 작업의 DOM 변경 직후 기록한다. 버튼을 즉시 한 번 누르고 `FieldView.enter`, 셰이더 준비, `beginPlay`, 조작 가능 상태, 신뢰된 키 또는 터치 입력, `stepPlayer`의 좌표 변화와 그 뒤의 첫 필드 렌더 호출 완료를 구분한다. 물리적인 화면 표시 시각이나 GPU 동기 읽기 시간은 포함하지 않는다.
- 주문은 실제 클릭 또는 터치로 시전한다. 이동 후 10초 이상 지나고 첫 시전이 끝나면 메뉴의 공방 단추를 통해 입장한다. 공방 입장은 DOM 단추 핸들러를 쓰며, 실제 입력으로 공방을 여는 회귀는 별도로 수행한다. 첫 이동, 이동 후 10초, 첫 시전, 첫 공방 렌더, 공방 음악 재생 후의 누적 비용을 계산한다.
- 네트워크는 CDP의 NavigationStart 기준이다. 기준 시점까지 시작한 요청을 늦게 끝난 것까지 합산한다. `body`는 서버의 압축된 Content-Length, `wire`는 헤더를 포함한 Chromium의 수신 바이트다. 304와 캐시 적중은 본문 0으로 집계한다. 브라우저 기록을 서버의 응답 경로·상태·압축 본문 크기와 대조한다. 실패·재시도와 늦은 완료 건수도 원시 행에 남긴다. 내장 data URL의 비용은 HTML에 들어 있다.
- `endurance.mjs`는 별도의 저화질 시험으로 마을의 같은 4m 구간에 위치를 고정해 6초마다 돌아오는 10회 왕복이다. 시계와 렌더 루프는 그대로 돈다. 프레임 간격, 50ms 초과 작업, JS 힙, 텍스처, 지오메트리, 지면 메시와 시트 대기를 기록한다. 지면은 21×21 꼭짓점, 인덱스 2,400개, renderOrder 0.5로 식별한다. W1에는 지형 스트리밍 대기열이 없어 null이다. GC는 계측 전후에만 요청한다.
- 각 JSONL 파일은 새 경로가 필요하다. 부분 재현은 `DEVICES=touch`, `CASES=resume`, `FROM=3 N=1`처럼 지정한다. 단일 빌드나 20회 미만 결과는 탐색용으로 구분한다. 중앙값은 가운데 두 값의 평균을 허용하며 p95는 오름차순 ceil(0.95×n)번째 값이다.
