# F3 실험 재현과 검증

비교판만 열려면 이 브랜치의 저장소 루트에서 `node lab/f3/build.mjs`를 실행하고 `lab/f3/dist/surima-f3.html`을 연다. Node.js 22.18 이상이 필요하다. 이 명령은 확정한 [잠금](results/lock.json)과 [검증 요약](results/review.json)을 읽으며 경기나 서버를 시작하지 않는다. 브라우저에서 파일을 직접 열 수 있다. [빈 평가표](scorecard.html)는 개별로 인쇄할 수 있다.

## 1. 기준과 준비

기준은 [c7d9c60](https://github.com/aldol2678/surima/commit/c7d9c60ee4807dfd5f7b0a9733aa1d5b4bac4106)이다. 이 브랜치의 `lab/f3` 밖 파일은 모두 그 기준과 같다. 다른 체크아웃에서 비교판을 만들 경우 `base.mjs`는 `index.html`의 바이트가 다르면 로컬 Git 객체에서 해당 커밋의 원본을 읽어 해시를 다시 확인한다. 전체 재현은 아래처럼 **기준과 실험 코드만 있는 별도 작업 트리**에서 한다. 기준 객체를 찾을 수 없는 얕은 복제본에서는 먼저 해당 브랜치의 기록을 받는다.

```bash
git clone --branch codex/f3-terrain-lab https://github.com/aldol2678/surima.git surima-f3
cd surima-f3
BASE=c7d9c60ee4807dfd5f7b0a9733aa1d5b4bac4106
git rev-parse HEAD
git diff --exit-code "$BASE" -- . ':(exclude)lab/f3'
sha256sum index.html house.wasm package-lock.json docs/invasion.bot.js
```

결과 ZIP과 기준 저장소만 있어도 된다. 기준 체크아웃에 ZIP의 `lab/f3` 폴더만 같은 경로로 복사한다. 게임 자산과 패키지 설치물은 ZIP에 넣지 않았다. ZIP을 풀고 **압축을 푼 루트에서 먼저** `sha256sum --check --quiet SHA256SUMS`로 검증한다. 파일을 다시 생성하는 명령은 작업용 사본에 실행한다.

사용 환경은 Debian 13 x86-64, Node.js 24.22.3, npm 11.19.1, Rust 1.99.1, Playwright 1.63.0, Chromium 153.0.8010.12다. 기존 `.github/workflows/quick.yml`과 `full.yml`의 시험 경로를 유지했다. 실험용 도구에는 새 npm 의존성이 없다. 아래 예시는 Bash, rustup, Chromium 실행용 시스템 라이브러리, 한글 글꼴이 있는 Linux 기준이다. Chromium 설치가 이미 맞으면 임시 설치를 생략할 수 있다.

```bash
set -eo pipefail
export F3_OUT="$(mktemp -d)"
echo "$F3_OUT"
mkdir -p "$F3_OUT/checks/tests"
npm ci
npm run check
node docs/rain.test.mts
PW_DIR="$(mktemp -d)"
npm install --prefix "$PW_DIR" playwright@1.63.0
"$PW_DIR/node_modules/.bin/playwright" install chromium
export NODE_PATH="$PW_DIR/node_modules${NODE_PATH:+:$NODE_PATH}"
node docs/rain.e2e.mts | tee "$F3_OUT/checks/rain.e2e.log"
env -u TRY LOUD=1 node docs/rain.bots.mts 12 6 > "$F3_OUT/checks/baseline.log"
tail -17 "$F3_OUT/checks/baseline.log"
(cd rust-core && rustup toolchain install)
node rust-core/build.mts --check
for f in docs/*.test.js docs/*.test.mts docs/*.e2e.js docs/*.e2e.mts
do
  node "$f" > "$F3_OUT/checks/tests/$(basename "$f").log" 2>&1
done
cd lab/f3
```

기준 봇은 매 프레임 체력을 100으로 채운다. 1~12번 시드의 기존 세 전략 36판만 재현 표에 쓴다. 이 기록은 보정 없는 새 봇의 성과와 직접 비교하지 않는다. 원본 시험의 여우 경계는 `docs/field.test.mts`에서 확인할 수 있다.

## 2. 전체를 다시 돌리지 않고 자료 확인하기

이하 명령은 모두 `lab/f3`에서 실행한다. ZIP에 있는 `data`의 절대 경로를 `F3_OUT`으로 지정한다. 원본과 계산 결과를 대조하려면 아래처럼 사본을 쓴다. `node audit.mjs`와 `node analyze.mjs`는 브라우저 없이 저장한 로그로 검증할 수 있다. 실전 입력 재생과 화면 시험에는 위의 Playwright 환경이 필요하다.

```bash
DATA=/absolute/path/to/unpacked/data
export F3_OUT="$(mktemp -d)"
cp -a "$DATA/." "$F3_OUT/"
node verify.mjs
node plan.mjs check search "$F3_OUT/search.jsonl"
node plan.mjs check holdout "$F3_OUT/lock.json" "$F3_OUT/holdout.jsonl"
node lock.mjs
node audit.mjs
node analyze.mjs
node mixed.mjs
node tables.mjs
for f in lock.json selection.json audit.json review.json groups.csv controls.csv chain-pairs.csv contrasts.csv mixed.csv TABLES.md
do
  cmp "$F3_OUT/$f" "results/$f"
done
cmp "$DATA/analysis.json" "$F3_OUT/analysis.json"
node explore.mjs
cmp "$DATA/overview.html" "$F3_OUT/overview.html"
node replay.mjs search/P00/standard6/1005/terrain --events
node replay.mjs chain/P00/dense6/1008/terrain/1 chain/P00/dense6/1008/terrain/1.5
mapfile -t ids < "$DATA/checks/example-ids.txt"
node trace.mjs "${ids[@]}"
cmp "$DATA/trace.html" "$F3_OUT/trace.html"
node tracecheck.mjs
```

`verify.mjs` 시험 안의 가상 행은 일정 검사에만 쓴다. `plan.mjs`는 전달받은 일정과 결과의 범위·필드·중복을 검사한다. `lock.mjs`는 기존 잠금을 덮어쓰지 않는다. 잠금이 있으면 실제 실행기·규칙 해시와 ID 순으로 정렬한 탐색 결과, 재계산한 선정 ID를 대조한다. `audit.mjs`는 ID별 압축 상세 로그와 색인을 1대1로 읽어 전투 시작·입력·피해·종료·물리 예고를 다시 검사한다. `replay.mjs`는 기록된 이동 목적지와 조준 입력을 원본 페이지에 순서대로 넣어 행, 입력, 사건 로그 전체 일치를 요구한다. `failures.csv`의 `replay` 열에는 각 실패의 명령이 있다.

`overview.html`에서 단계·장면·전략·비교 무기와 그래프의 설정을 고른 뒤 **직접 해 볼 배치 찾기**를 펼친다. 마력을 아끼면서 시간과 받은 피해가 늘지 않은 배치, 사격만 한 배치, 사망·시간 초과가 있었던 배치 등을 찾을 수 있다. 필터는 아래의 개별 쌍에만 적용한다. 실패한 판에는 실제 종료 시간을 표시하며 위의 실패 포함 평균에만 150초를 적용한다. 비교판에서 같은 장면과 배치 번호를 입력하면 전투의 시작점을 재현할 수 있다.

`trace.mjs` 뒤에 원하는 경기 ID들을 쓰면 해당 경기로 시작하는 `$F3_OUT/trace.html`을 다시 만든다. 이 파일에서 ‘다른 경기 파일 열기’를 누르고 ZIP 안의 `data/detail`에서 꺼낸 경기 파일을 고르면 인터넷 없이 시점별 피해·마력과 명중·조준·대기·기둥 기록을 볼 수 있다. Chromium에서 압축 파일을 직접 연다. 이 화면은 저장한 입력과 결과를 보여 준다. 실제 게임 판정의 동등성은 `replay.mjs`에서 다시 실행해 검증한다.

## 3. 새로 실행하기

1절에서 만든 빈 `F3_OUT`을 사용한다. 2절을 실행했다면 다시 새 경로를 잡고 `mkdir -p "$F3_OUT/checks"`를 실행한다. 기본 출력은 `lab/f3/out`이다. 스크립트는 한 출력 경로에서 한 프로세스만 쓰는 것을 전제로 한다. `--lanes`는 한 프로세스의 브라우저 동시 실행 수이며 1~8을 받는다. 이 실험의 CPU 할당량은 코어 4개, 메모리 상한은 16 GiB였다.

### 예비 시험과 대조

```bash
node verify.mjs
node --test statistics.test.mjs
node plan.mjs emit search > "$F3_OUT/search.jobs.jsonl"
node preflight.mjs | tee "$F3_OUT/checks/preflight-final.log"
node -e 'const fs = require("node:fs")
for (const line of fs.readFileSync(process.argv[1], "utf8").trim().split("\n")) {
  const j = JSON.parse(line)
  if (j.preset === "P08" && j.seed === 1002) console.log(line)
}' "$F3_OUT/search.jobs.jsonl" > "$F3_OUT/preflight/pilot.jobs.jsonl"
F3_OUT="$F3_OUT/preflight/lanes4" node run.mjs search "$F3_OUT/preflight/pilot.jobs.jsonl" --lanes 4
node mechanics.mjs > "$F3_OUT/checks/mechanics.jsonl"
node run.mjs control --lanes 3
```

- `preflight.mjs`는 별도 경로에서 P00·표준·1001번 네 전략을 실행한다. 첫 완료 뒤 자식 프로세스를 강제 중단하고, 재개 후 기존 완료 파일의 바이트를 대조한다. 네 전략을 처음부터 한 번 더 실행하고 계측을 뺀 원본 페이지에도 같은 입력을 넣어 초기 상태, 판정, 시간, 적·플레이어 체력, 마력, 기둥 기록을 대조한다.
- 예비 16판은 처리량 확인용이다. 이때 나머지 6,384판은 의도적으로 신청하지 않았다. 피크 메모리는 Linux cgroup의 `memory.current` 표본 최댓값이며 같은 환경의 다른 프로세스도 포함한다. 본실험은 여유를 두고 3개로 진행했다.
- `mechanics.mjs`는 P00~P15 각각에서 물리 활성 경계, 실제 시전과 마력, 재사용, 비 시작·종료와 복구, 새 기둥, 예고, 의도한 자가 피해를 확인한다. `control`은 표준 P00의 1001~1006번에 체력 보정 유무와 세 가지 마력 문턱을 교차한 별도 36판이다.

### 탐색, 잠금, 독립 검증과 연쇄

```bash
node run.mjs search "$F3_OUT/search.jobs.jsonl" --lanes 3
node plan.mjs missing search "$F3_OUT/search.jsonl" > "$F3_OUT/pending.jsonl"
node plan.mjs check search "$F3_OUT/search.jsonl"
node audit.mjs --search
node lock.mjs
cat "$F3_OUT/lock.json"
node integrity.mjs
node paths.mjs search
node plaincheck.mjs search > "$F3_OUT/checks/plain-search.jsonl"

node plan.mjs emit holdout "$F3_OUT/lock.json" > "$F3_OUT/holdout.jobs.jsonl"
node run.mjs holdout "$F3_OUT/holdout.jobs.jsonl" --lanes 3
node plan.mjs missing holdout "$F3_OUT/lock.json" "$F3_OUT/holdout.jsonl" > "$F3_OUT/pending-holdout.jsonl"
node plan.mjs check holdout "$F3_OUT/lock.json" "$F3_OUT/holdout.jsonl"

node paths.mjs holdout
node plaincheck.mjs holdout > "$F3_OUT/checks/plain-holdout.jsonl"
node run.mjs chain --lanes 1
node audit.mjs
node analyze.mjs
node mixed.mjs
node tables.mjs
node explore.mjs
node explorecheck.mjs "$F3_OUT/overview.html" "$F3_OUT/groups.csv" "$F3_OUT/checks/screen"
node build.mjs "$F3_OUT"
node playcheck.mjs "$F3_OUT" "$F3_OUT/checks/compare"
node placementcheck.mjs
node livecheck.mjs
node print.mjs results/decision.html scorecard.html
```

`lock.mjs`를 처음 실행하면 [선정 규칙](PLAN.md)으로 탐색 6,400판만 읽어 `selection.json`과 `lock.json`을 만든다. 실제 실험에서는 검증을 시작하기 전에 이 두 파일을 커밋했다. `holdout`은 시작·재개·종료할 때마다 잠금을 다시 확인한다. `integrity.mjs`는 임시 디렉터리에만 잘못된 행, 중복 신청, 달라진 해시, 순서를 바꾼 후보를 넣어 거부 여부를 확인한다. `chain`은 매번 새 경기로 두 배율을 실행한다. 실제로는 별도 출력 경로에서 탐색과 병행한 뒤 `chain.*.jsonl`, `chain.jsonl`과 `detail/chain`만 모았다. 기본 배율의 48판은 본실험의 해당 P00 48판과 입력 및 결과를 대조한다. 연쇄와 대조 경기로 본실험의 빈자리를 채우지 않는다.

### 실패 장면을 다시 보기

`plaincheck.mjs`는 각 단계의 설정·장면·전략별 첫 시드와 모든 사망·시간 초과의 합집합만 다시 실행한다. 이때 전투 판정에 쓰는 원본 페이지에 봇 정책과 피해 계측기를 설치하지 않는다. 원시 파일의 조작을 넣은 뒤 초기 배치, 설정, 입력, 종료 틱과 판정, 적과 플레이어 체력, 소비·잔여 마력, 실제 기둥 로그를 대조한다. 출력의 `plainSha256`은 이 계측 없는 기록의 해시다. `traceSha256`은 원래 상세 로그의 해시다. 형식이 다르기 때문에 두 해시가 같은지로 판정하지 않는다.

`node paths.mjs search`와 `node paths.mjs holdout`은 색인에 있는 모든 사망·시간 초과의 기록 입력을 하나씩 다시 실행한다. 새 판으로 세지 않는다. 검증한 위치 표본은 `replays/<ID>.json.gz`에 별도로 저장하고 `paths-search.csv`와 `paths-holdout.csv`에 거리와 남은 적을 요약한다. 중단되면 같은 명령을 다시 실행한다. 이미 저장된 표본을 다시 확인한 뒤 없는 것만 재생한다. 별도 위치 표본은 `trace.mjs`에서 그 ID를 예시로 선택하면 화면에도 표시된다.

```bash
node replay.mjs search/P08/dense6/1004/terrain --positions
node replay.mjs search/P00/standard6/1005/terrain --events --positions
node trace.mjs search/P08/dense6/1004/terrain search/P00/standard6/1005/terrain chain/P00/dense6/1008/terrain/1 chain/P00/dense6/1008/terrain/1.5
node tracecheck.mjs
```

`--positions`는 원본 입력만 재생하는 동안 이동 전의 적 좌표와 매 판단 직전, 종료 직후의 플레이어·적 위치, 남은 체력과 마력을 읽는다. 봇은 이 자료를 받지 않는다. 거리 표본은 0.25초마다 한 번이므로 틱 사이의 최솟값을 보장하지 않는다. 원본 봇은 적을 기둥 터로 옮길 때 `hx/hz`를 바꾼다. 적 감지 규칙이 생성 시 복사한 귀환점은 그대로다. 따라서 싸우다 이탈한 적이 원래 출현 지점 가까이 걸어가기도 한다. 이 행동은 네 전략과 비교판에 똑같이 남겼고, 전멸을 확인하기 전에는 성공으로 세지 않았다.

### 중단과 재개

진행 중 `node audit.mjs --progress`로 마지막 탐색 색인을 읽거나 `node audit.mjs --progress --holdout`으로 독립 검증의 마지막 색인을 확인한다. 처음 64판이 쌓인 뒤부터 실행할 수 있다. 중단하려면 실행기에 SIGINT 또는 SIGTERM을 보낸다. 현재 판을 마친 뒤 색인과 남은 일정을 쓰고 종료한다. 강제 종료나 정전으로 색인 갱신이 늦어도 완료한 ID별 파일에서 되살릴 수 있다. 같은 버전과 `F3_OUT`으로 중단된 `node run.mjs ...` 명령을 그대로 재실행하면 된다. 실행 중에는 다른 쓰기 프로세스를 열지 않는다.

```bash
# 중단된 탐색의 예시. 원래 경로를 다시 지정한다.
export F3_OUT=/absolute/path/to/previous/output
node run.mjs search "$F3_OUT/search.jobs.jsonl" --lanes 3
node plan.mjs missing search "$F3_OUT/search.jsonl" > "$F3_OUT/pending.jsonl"
node plan.mjs check search "$F3_OUT/search.jsonl"
# 독립 검증이 중단됐다면 이쪽만 실행한다.
node run.mjs holdout "$F3_OUT/holdout.jobs.jsonl" --lanes 3
node plan.mjs missing holdout "$F3_OUT/lock.json" "$F3_OUT/holdout.jsonl" > "$F3_OUT/pending-holdout.jsonl"
node plan.mjs check holdout "$F3_OUT/lock.json" "$F3_OUT/holdout.jsonl"
```

- `--limit 256`은 신청한 미완료 ID 중 최대 256개만 새로 실행한다. 반복하면 다음 묶음으로 이어진다. `node run.mjs search --collect`는 경기 없이 압축 로그만으로 색인과 `search.pending.jsonl`을 다시 만든다. 일정 인자 없이 `--collect`를 썼을 때 미완료가 있으면 종료 코드 1이다. `holdout`도 동일하다.
- `detail/<ID>.json.gz` 한 개를 임시 파일에 완전히 쓴 뒤 이름을 바꾼다. `*.part`는 완료로 세지 않는다. 색인은 64판마다, 그리고 종료할 때 재생성한다. `*.runs.jsonl`에 새 경기 수와 처리량이 쌓인다. 실패하면 새 브라우저로 한 번 재시도하며 두 번 실패하면 멈춘다. `*.errors.jsonl`과 `quarantine`에 있는 문제부터 조사한다. 색인과 상세 로그가 다르면 원본을 보존하고 원인을 확인한다. 실행기 또는 규칙이 달라졌다면 새 출력 경로에서 전체를 다시 시작한다.
- 통계와 원시 기록의 일치 여부는 `audit.json`의 `indexSha256`과 `sha256sum "$F3_OUT"/{search,holdout,chain,control}.jsonl`로도 확인할 수 있다. 경기 결과 파일의 순서는 ID의 오름차순이며 각 행 끝에 LF 하나가 붙는다. 실행 속도와 날짜는 별도 실행 로그에만 남는다.

## 4. 경기와 열 이름

### 시작점과 조작

- `scenario.mjs`는 기둥 터 중심 (−13, 189)에서 플레이어를 (−13, 180)에 두고 적을 (−13, 192) 둘레에 놓는다. 첫 배치의 각도는 `i / n * 6.283 + rand()`다. 순서는 뿔멧·덤불여우·덤불여우·뿔멧·떠돌이 홀씨·덤불여우이며 단독일 때는 첫 뿔멧만 둔다. 각 반경은 표준 5m, 밀집 3m, 분산 7m, 단독 5m다. 적의 체력 합은 여섯 마리 433, 뿔멧 한 마리 130이다.
- 지면 장애물, 지형 경계, 앞서 배치한 몸과 겹치면 같은 원에서 0.01라디안 간격으로 양·음 방향을 번갈아 검사해 가장 먼저 가능한 자리를 선택한다. 최초 5틱 뒤 적을 놓고 물리를 깨운 30틱 동안 움직일 수 있어 첫 판단 직전에 같은 원의 유효 좌표와 정지 속도를 다시 준다. 이미 피해가 발생했다면 실패로 중단한다. `initial.positions`의 `angle`과 `shift`, `initial.start`의 모든 쌍별 거리·표면 간격, 주인공과의 거리, 장애물 여유를 보관한다. 준비 구간은 전투 시간에서 뺀다.
- `gameSeed = seed * 7919 + 13`이다. 게임과 배치의 Mulberry32는 같은 초깃값으로 별도로 시작한다. 조준은 `gameSeed ^ 0x4f27c91b`로 따로 시작한다. 매 판단마다 x, z 각각 `(u1 + u2 − 1) × 0.35 m` 오차를 뽑는다. 대기하는 동안에도 같은 수의 난수를 사용한다. 축별 범위가 ±0.35m다. 사격의 높이는 적 몸 중심이다. `audit.mjs`는 경기 로그의 각도와 오차를 두 난수열에서 다시 계산한다.
- `page.mjs`와 `match.mjs`는 원본 `docs/invasion.bot.js`의 Chromium 실행과 가상 시계를 사용한다. 한 판마다 새 컨텍스트에서 실제 HTML과 내장 WASM을 실행한다. 화면 그리기를 줄여도 60Hz 게임 틱을 건너뛰지 않는다. `fight.mjs`에서 15틱마다 판단하고 가장 가까운 적이 4m 안으로 왔을 때 기둥 터 반경 9m의 16개 지점 중 위험이 가장 낮은 쪽으로 이동한다. 적이 9m보다 멀어지거나 목적지에 1m 안으로 접근하면 목적지를 해제한다.
- `policy.mjs`는 현재 보이는 위치·속도로 0.6초 뒤 기둥 경로를 선형 추정한다. 실제 미래 위치나 다음 난수를 읽지 않는다. 세 지형 마법의 문턱은 밀기 비용, 비 비용+5, 기둥 비용+밀기 비용이다. 혼합은 적 둘 이상이 들어올 기둥 경로나 젖어서 즉시 맞힐 수 있는 기둥이 있을 때 사용 가능한 지형 마법을 우선한다. 아니면 불탄을 충전한다. 충전 중에는 다른 행동으로 바꾸지 않는다. `shoot`와 `rock`은 슬롯 0과 3을 확인하고 마우스를 실제로 누른 뒤 완충 시점 이후 판단에서 놓는다. 지형 마법도 원본 조준·끌기·미리 보기·놓기 경로를 통과한다.
- 150초(9,000틱) 이내 매 틱에서 플레이어 사망을 먼저 확인하고 이어 전멸을 확인한다. 같은 틱의 동시 사망은 패배다. 시작한 적의 참조를 끝까지 유지하고 생존한 적이 삭제되면 실패한다. 적이 돌아가거나 회복해도 처치로 기록하지 않는다. 마법 비용이나 예고 기준, 초기 배치, 체력 장부가 맞지 않는 판은 유효 경기로 쓰지 않는다.

### 원시 자료

| 파일 또는 열 | 의미 |
| --- | --- |
| `{search,holdout}.jobs.jsonl` | 패킷의 일정 생성기로 만든 전체 신청 ID와 조건 |
| `{search,holdout,control,chain}.jsonl` | 완료한 한 경기당 한 줄. 원래 신청 필드와 기준 및 실행기 해시, `initialSha256`, `traceSha256`, 종료 상태·합계가 있다 |
| `detail/<ID>.json.gz` | 압축 해제 시 `row`가 해당 색인 행이고 `trace`가 초기 상태·적용 설정·입력·피해·회복·전도·사격·주인공 사건이다 |
| `trace.inputs` | `tick`은 판단 전까지 지난 틱 수다. `move`는 이동 목적지, `jitter`는 축별 오차, `cost`는 실제 차감액이다. 효과 사건의 `tick`, 전도의 `frame`은 첫 틱을 1로 센다 |
| `trace.applied` | 비 지속, 소나기 재사용, 비·돌기둥·밀기 마력, 울림 피해·폭, 솟기 피해 순서다. 각 점 표기를 중첩 객체로 풀어 원본 숫자 키만 바꾼다. 경기마다 읽어 확인하고 종료 때 원본 복구도 대조한다 |
| `effective`, `actual`, `healed`, `overkill` | 적별 `clamp(시작 HP − 종료 HP, 0, 시작 HP)`의 합, 실제 잃은 체력 합, 회복 합, 0을 밑돈 초과량이다. 회복 후 재타격 때문에 `actual`이 `effective`보다 클 수 있다 |
| `mana`, `refund`, `mp` | 차감한 마력 총합, 자리가 막힌 솟기의 반환액, 종료 마력이다. 자연 회복·처치 보상·반환액을 소비 총합에서 빼지 않는다. 막힌 기둥의 재사용은 원본의 0.4초다 |
| `first80`, `win80` | 누적 차감액이 처음 80을 넘기 직전의 유효 피해와 끝까지 80 이하로 이겼는지다. 80을 넘지 않은 판은 종료 시점까지 포함한다 |
| `taken`, `heroHeal`, `self`, `refill` | 플레이어 체력 감소, 실제 회복, 그 감소 중 무너지는 기둥에 맞은 양, 대조용 강제 보정량이다. `self`에는 처음부터 서 있던 기둥도 포함된다 |
| `fell`, `land`, `landHit` | 넘어지기 시작한 수, 착지까지 끝난 수, 그중 울림이나 물리 압착으로 적의 체력을 줄인 기둥 수다. 경기 종료 때 넘어지는 중이면 착지에 넣지 않는다 |
| `stone`, `raised`, `riseHit` | 마력을 낸 돌기둥 시전 수, 성공한 생성 수, 솟기로 적 체력을 줄인 기둥 수다. 도중 종료와 막힘을 구별한다 |
| `shotHit`, `shotMiss`, `inFlight` | 사격의 원본 적중 표시, 적중 없이 사라진 발사체, 종료 때 아직 판정 전인 발사체다. 사격 적중률의 분모에서 판정 전은 제외한다 |
| `wait`, `firstHit`, `lastSeconds` | 새 행동을 못 한 0.25초 판단 횟수를 사유별로 센다. 조준 취소도 조준 대기다. 첫 피해는 최초 적 HP 감소가 있는 판만, 마지막 적 시간은 한 마리가 남은 시각부터 성공까지 관측된 판만 평균 낸다. 단독은 0초부터이며 여러 마리가 동시에 끝나면 마지막 한 마리 구간이 없을 수 있다 |

`meter.mjs`는 적의 실제 체력 쓰기를 유일한 피해 기준으로 삼는다. `world.crush`는 이미 계산된 물리 합계를 한 번만 읽고 다음 HP 감소와 대조한다. `run.wound`는 출처만 붙인다. `direct` 직접 사격, `burn` 화상, `rise` 솟기, `push` 밀기, `crush` 기둥 압착, `shock` 착지 울림, `debris` 잔해, `unknown` 미분류다. Rust 합산값과 접촉 위치·질량·속도를 맞출 수 없거나 출처가 섞이면 미분류에 둔다. 개별 사건의 `source`와 `depth`는 서로 독립이다. `chainShock`은 `shock` 중 깊이 1 이상인 부분합이다. `chainTriggers`는 그 깊이의 착지 수, `chainHits`는 이 울림으로 체력이 실제 줄어든 적중 건수다. 별도 실험에서만 원본의 `land`와 `p.chain`을 따라 이 울림 인자에 1.5를 곱한다.

### 집계와 해석

`groups.csv`는 탐색 256행과 독립 검증 64행이다. `analysis.json`에는 같은 통계 외에 연쇄 48쌍과 체력 대조 6개 집계가 포함된다. 빈 수치는 JSON에서 `null`, CSV에서 빈칸이다.

#### 혼합 전술의 사후 비교

`mixed.mjs`는 주 결과를 계산한 뒤 독립 검증의 원본·세 후보와 네 장면, 총 16조합에서 혼합을 고를 이유를 따로 살핀다. 혼합과 불탄이 전부 이긴 자료에서만 실행한다. `mixed.csv`의 마력·시간·받은 피해는 배치별 혼합에서 불탄을 뺀 값의 평균이다. 주 분석과 같은 64개 시드를 같은 난수열로 5,000번 복원추출한다. 사격만 쓴 판도 포함한다. 이 95% 구간은 각각의 사후 비교에만 해당하며 다중 비교 보정은 하지 않았다.

- `usedBoth`는 지형과 사격을 모두 쓴 판, `shotOnly`는 사격만 쓴 판이다. `sameShotOnly`는 사격만 쓴 판 중 판단과 사건 해시까지 불탄 전략과 같은 수다. 지형 조준을 취소한 경우 사격만 해도 입력 시점이 달라질 수 있다.
- `saving`은 마력을 덜 쓰고 시간과 받은 피해도 늘지 않은 판이다. `usedBothSaving`과 `usedBothSavingSeeds`는 그중 실제로 두 전술을 함께 사용한 판의 수와 번호다. 이 사례로 가설 판정이나 선정 순서를 바꾸지 않는다.

#### 전체 집계와 구간

- 모든 판의 유효 피해 합을 소비 마력 합으로 나눈다. `vsFire`와 `vsRock`은 같은 설정·장면의 불탄과 바위 효율로 각각 나눈 값이다. 실패도 포함한다. `winChange`는 같은 장면·전략의 P00 대비 성공률 차이, `winVsFire`는 같은 설정·장면의 불탄 대비 차이다. 성공률 차이 0.01은 1%p다. `penalizedSeconds`는 모든 실패를 150초로 놓은 평균, `successTime`은 성공한 판만의 시간이다.
- `use`에서 지형과 사격 모두, 사격만, 지형만, 아무것도 쓰지 못한 경우를 구분한다. 시전 중 게임이 끝나도 실제 비용을 냈으면 행동으로 센다. `pairedFire`와 `pairedRock`은 같은 시드에서 한쪽만 성공하거나 양쪽 다 실패한 횟수를 보존한다. 양쪽이 모두 이긴 경우에만 해당 전략에서 비교 전략을 뺀 소비 마력·시간·받은 피해의 차이와 마력을 아낀 횟수를 덧붙인다. 이 조건부 설명은 선정이나 주 가설의 판정을 바꾸지 않는다.
- 두 단계는 섞지 않는다. `statistics.mjs`는 시드를 정렬한 뒤 단계별 Mulberry32 난수 시드 20261224와 20261225로 각각 5,000회 복원추출한다. 매번 25개 또는 64개 시드 표본을 뽑아 모든 설정·장면·전략에 함께 쓴다. 각 배율은 표본 안에서 분자·분모 합부터 다시 계산한다. 산출 불가인 횟수 `undefinedDraws`는 따로 기록한다. 나머지의 2.5백분위수와 97.5백분위수를 선형 보간한다. 이 95% 구간은 비교별 구간이다. 여러 조합 중 가장 좋은 것을 사후 선택한 효과나 사람 간 차이를 반영하지 않는다.

### 직접 조작 시험의 범위

`playcheck.mjs`는 프레임만 제어해 PC와 두 터치 화면에서 실제 조작·취소·재시작·사망·저장 격리를 검사한다. 추가 PC 시험은 단독 1011번의 고정 마우스 입력으로 전멸을, 뒤로 멀리 이동한 뒤 살아남은 적이 있을 때 시간 초과를 확인한다. 헤드리스 포인터 잠금에서 상대 이동과 이 추가 시험의 누르기·놓기는 원본의 마우스 이벤트 수신기에 직접 전달한다. `placementcheck.mjs`는 별도로 네 장면 × 원본과 후보 3개의 지도 좌표와 전투 시작 기록 전체를 ID별 실험 파일과 대조한다. `livecheck.mjs`는 초기화 스크립트 없이 파일을 열어 브라우저 자체 시계로 조작을 확인한다. 실기기 성능과 사람의 체감은 별도 검토 대상이다.
