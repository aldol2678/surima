# 검수 재현

코드 저장소 루트에서 실행한다. [기존 빌드 안내](../BUILD.md)에 따라 고정 Rust 도구 모음과 WASM 대상을 설치한다. 로컬 검수 환경은 Node 24.22.3, Rust 1.99.1, Playwright 1.62.1과 Chromium 156.0.8078.79였다. 프로젝트 빠른 확인은 Node 22를 사용한다. 브라우저 검사에는 Playwright가 Node의 모듈 탐색 경로에 있어야 한다. 일부 기존 시험은 Playwright 기본 Chromium을 직접 사용한다.

## 기준 파일과 비교

원본 ZIP을 새 경로에 풀고 `PACKET`을 그 디렉터리의 절대 경로로 지정한다. 이 경로에 START-HERE.md와 legacy가 있어야 한다. 아래 예시는 Bash에서 한 세션으로 실행한다. 산출물은 임시 디렉터리에 둔다.

```bash
set -eu
: "${PACKET:?인계패킷을 푼 디렉터리}"
OUT=$(mktemp -d)
REPO=$(pwd)
BASE=5b8e074de79aa9631eeead5bb08ea74959c8e7b9
GAME=41b277d4cbe134e3882b9f7e3f7f8c89dcd4d7b9
(cd "$PACKET" && sha256sum -c SHA256SUMS)
git show "$BASE:index.html" > "$OUT/79.html"
git show 29eb71e699224351cfbeb2d830297e1b8de5c913:index.html > "$OUT/legacy.html"
git diff --exit-code "$GAME" -- . ':(exclude)docs'
npm ci
npm run scripts
npm run check
node rust-core/build.mts --check
for f in docs/*.test.js docs/*.test.mts
do
  node "$f"
done
node docs/runes.test.cjs
mkdir -p "$OUT/trials" "$OUT/matrix"
node docs/rune-trials.cjs "$PACKET/legacy" "$OUT/trials"
for f in actual.json boundaries.json matrix-free.json
do
  cmp "$PACKET/legacy/expected/$f" "$OUT/trials/$f"
done
(cd "$OUT/matrix" && SURIMA="$REPO" node "$PACKET/legacy/qa/matrix.cjs")
cmp "$PACKET/legacy/expected/matrix.csv" "$OUT/matrix/matrix.csv"
wc -l "$OUT/matrix/matrix.csv"
sha256sum "$OUT/matrix/matrix.csv"
M45_LOG="$OUT/plays.json" node docs/m45-play.test.js
node docs/chain-balance.cjs > "$OUT/chain-balance.json"
```

[기준 실행](evidence/baseline.log)은 `git worktree add --detach "$OUT/baseline" "$BASE"`로 분리한 #79에서 같은 룬·시험장 비교를 실행한 결과다. 기존 버전에 고정된 저장 검사의 해시 조건을 유지하고, #79에는 [별도 왕복 검사](../m45-save.cjs)를 쓴다.

## 필드와 연구실

테스트는 새 브라우저 문맥을 만들고 종료한다. 저장 시험은 테스트 출처에만 기록한다. 서버를 모의한 저장 이전 시험은 URL을 브라우저 내부에서 처리한다. 오래된 시험 중 기본 Chromium 경로를 쓰는 경우에는 Playwright 브라우저 설치가 필요하다. 여기서는 시스템 Chromium을 연결했고 저장 이전 재시도와 기존 필드 룬 재검수에 `--disable-gpu-compositing`을 추가했다.

```bash
export QA_CHROMIUM=/usr/bin/chromium F06_CHROMIUM=/usr/bin/chromium
mkdir -p "$OUT/field" "$OUT/ui"
node docs/chain-field.e2e.cjs
node docs/terrain-field.e2e.cjs
node docs/m45-save.cjs "$OUT/79.html"
node docs/title-transfer.js "$OUT/legacy.html"
node docs/title-field.js
node docs/trial-play.e2e.cjs
node docs/runes-field.e2e.cjs
node docs/mage-tower.e2e.mts 'PC에서 E로'
node docs/mage-tower.e2e.mts '폰에서 입장'
for i in 1 2 3
do
  node docs/forest-boss.e2e.mts > "$OUT/boss-$i.log"
done
SHOTS="$OUT/ui" node docs/m45-ui.cjs
node docs/m45-roundtrip.cjs
node docs/m45-playback.cjs
M45_OUT="$OUT/field" node docs/m45-field.e2e.cjs
```

## 부하와 프리뷰

부하는 다른 브라우저 시험이 끝난 뒤 실행한다. `perf.json`의 `raw`는 조건별 표본, `stress.out`은 100회 정리 내역, `summary`는 집계다. `M45_PAIR=1`로 성능 검사에 기준과 두 기능 끔만 남겨 번갈아 측정할 수 있다. 10분 검사는 실제 경과 시간을 사용한다.

```bash
node docs/m45-soak.cjs
node docs/m45-perf.cjs "$OUT/79.html" "$OUT/perf.json"
node docs/m45-preview.cjs "$GAME"
mkdir -p "$OUT/remote"
PREVIEW_URL=https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/ \
  M45_OUT="$OUT/remote" node docs/m45-field.e2e.cjs
(cd docs/m45-qa && sha256sum -c SHA256SUMS)
```

프록시가 필요한 환경에서는 Node 24의 `--use-env-proxy`를 사용한다. 원격 필드 검사는 허용된 독립 Worker 루트만 열고 시작 전에 로컬과 원격 HTML의 SHA-256을 비교한다. `M45_DEVICE=pc` 또는 `M45_DEVICE=touch`로 한쪽만 재실행할 수 있다. 프리뷰가 다른 리비전으로 교체되면 해시 확인에서 멈춘다.

## 제출 자료만 확인하기

`node docs/m45-qa/verify.cjs`로 보관된 파일의 SHA-256, 원격 빌드 식별값, 실제 필드와 대여판의 단계별 발사·지면·잔흔·예약 기록 및 실험 화면 수치, 48장 전후 화면과 정리 내역을 교차 확인한다. 이 검사는 오프라인에서 실행할 수 있다.
