# M5 프레임 비용 재현

[보고서](README.md) · [원자료](evidence) · [이전 인수 자료](../m45-qa/README.md)

## 기록만 검증하기

게임 빌드 `71072c8`과 이 폴더를 포함한 #81의 검수 커밋에서 저장소 루트를 기준으로 실행한다. Node 24를 사용하며 브라우저나 네트워크는 필요 없다. 검증기는 해시, 프레임별 작업량, 원자료에서 다시 계산한 중앙값과 p95, WebGL 호출량, 정리 지표, 플레이 및 기존 회귀 출력을 확인한다.

```sh
node docs/m45-qa/verify.cjs
node docs/m5-qa/verify.cjs
```

## 독립적인 성능 측정

Git에 이전 버전 이력이 필요하다. Node 24.22.3, Playwright 1.62.1, Linux Chromium 156.0.8078.79와 SwiftShader를 썼다. Playwright는 프로젝트의 개발 의존성에 포함되지 않아 Node의 모듈 검색 경로에 별도로 준비해야 한다. 아래 Bash 명령은 저장소 루트에서 순서대로 실행한다. 브라우저 성능 측정 중 다른 QA를 병렬로 실행하지 않는다. `OUT`은 임시 디렉터리이고 새 측정값이 제출된 원자료를 덮어쓰지 않는다.

```bash
set -eu
npm ci
node -p "require('playwright/package.json').version"
export QA_CHROMIUM=/usr/bin/chromium F06_CHROMIUM=/usr/bin/chromium
OUT=$(mktemp -d)
BASE=5b8e074de79aa9631eeead5bb08ea74959c8e7b9
BEFORE=2849ef5071e80b62e76d365e2562721e7ba79c3d
GAME=71072c8d3cd519c4295208deca5d66914c92fc04
git show "$BASE:index.html" > "$OUT/79.html"
git show "$BEFORE:index.html" > "$OUT/before.html"
git diff --exit-code "$GAME" -- . ':(exclude)docs'
node docs/m5-compare.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/candidate.json"
node docs/m45-perf.cjs "$OUT/79.html" "$OUT/acceptance-perf.json"
if node -e 'process.exit(require(process.argv[1]).offDeltaP95 > .10 ? 0 : 1)' "$OUT/acceptance-perf.json"
then
  M45_PAIR=1 node docs/m45-perf.cjs "$OUT/79.html" "$OUT/off-pair.json"
fi
```

`m5-compare`는 세 버전 각각에 별도의 페이지를 열고 고정 시드 11로 실제 필드를 시작한다. 6가지 순서를 한 번씩 거친 뒤 일곱 번 반복한다. `restart`는 매번 새로 배치하고 시전 후 18틱 갱신, 렌더링, 종료, GC 순으로 진행한다. `continuous`는 처음에만 배치하고 6회 예열 이후 같은 장면을 42프레임 연속 진행한다. 전후의 칸·자동 주문·장판·렌더 호출·삼각형 수가 달라지면 중단한다. 각 페이지에서 강제로 그림자를 갱신하고 렌더링 직후 한 픽셀을 읽는다. 벽시계 시간은 달라질 수 있다.

`m45-perf`의 기본 실행은 기존 R09와 R10에 쓰인 100회 정리 검사와 5조건 비교다. 기획의 +10% 재측정 기준은 두 기능을 끈 경우에 적용된다.

## 비용 분해와 기능 회귀

아래 프로파일은 성능 시험과 분리한다. WebGL 호출을 감싸거나 별도의 렌더 타깃을 사용하므로 이 시험의 경과 시간을 위 프레임 시간과 합산하지 않는다.

```bash
node docs/m5-profile.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/before-profile.json"
node docs/m5-profile.cjs "$OUT/79.html" index.html "$OUT/after-profile.json"
node docs/m5-gpu.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/gpu.json"
node docs/m5-mesh.cjs
node docs/m5-rules.cjs
node docs/terrain.test.mts
node docs/chain.test.mts
M45_LOG="$OUT/plays.json" node docs/m45-play.test.js
node docs/terrain-field.e2e.cjs
node docs/chain-field.e2e.cjs
node docs/runes-field.e2e.cjs
node docs/m45-save.cjs "$OUT/79.html"
git show 29eb71e699224351cfbeb2d830297e1b8de5c913:index.html > "$OUT/legacy.html"
node docs/title-transfer.js "$OUT/legacy.html"
mkdir -p "$OUT/ui" "$OUT/field"
SHOTS="$OUT/ui" node docs/m45-ui.cjs
```

`title-transfer.js`는 Playwright 기본 Chromium 실행 파일을 사용한다. 이 환경에서는 그 경로도 시스템 Chromium에 연결했다. 저장 검사는 일회용 프로필에만 기록하고 WS1 이전 시험의 주소 요청은 브라우저 안에서 로컬 파일로 응답한다. 룬 CSV 및 시험장 JSON 비교에는 인계패킷의 `legacy`가 필요하다. [기존 재현 문서](../m45-qa/REPRODUCE.md)의 룬·시험장 비교 블록을 사용하고 게임 커밋은 위 `GAME`으로 지정한다.

## 독립 Worker 확인

원격 빌드가 교체된 뒤에는 해당 주소에서 이 커밋의 해시가 일치하지 않을 수 있다. 아래 요청은 별도 프리뷰에만 전송한다. `m45-field`는 접속한 페이지의 HTML 해시를 로컬과 비교한 뒤 고정된 배치에서 실제 필드 입력을 재생한다.

```bash
node docs/m45-preview.cjs "$GAME"
M45_OUT="$OUT/field" PREVIEW_URL=https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/ node docs/m45-field.e2e.cjs
```

환경의 HTTP 프록시를 써야 할 때는 첫 명령의 Node에 `--use-env-proxy`를 추가한다. 프리뷰의 일반 플레이에서는 기본값인 두 기능 끔이 적용된다. 실전 설정은 마을의 마법 연구실에서 적용한다.
