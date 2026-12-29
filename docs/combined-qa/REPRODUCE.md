# M4·M5 동시 활성화 검사 재현

[인수 보고서](README.md) · [측정 원자료](evidence/paired.json) · [검증기](verify.cjs)

## 저장된 자료 확인

제출 커밋 또는 검수 ZIP의 최상위에서 Node 24로 실행한다. 현재 빌드의 해시와 같은 회차끼리 비교하고 각 조건의 프레임 중앙값·p95·최대값을 다시 계산한다. 네트워크나 브라우저는 필요 없다.

```bash
node docs/combined-qa/verify.cjs
(cd docs/combined-qa && sha256sum -c SHA256SUMS)
```

이전 보고서의 검증기는 이전 HTML에 맞춰져 있다. 기존 빌드 전체를 확인할 때는 각 인수 커밋의 체크아웃을 사용한다.

## 새로 측정하기

저장소 루트에서 아래 Bash 명령을 한 세션으로 실행한다. 이전 이력을 포함한 Git 저장소, Node 24.22.3, Node에서 불러올 수 있는 Playwright 1.62.1, Chromium 156.0.8078.79를 사용했다. 저장소에는 Playwright가 포함되지 않는다. 빌드 환경을 준비할 때는 [기존 빌드 안내](../BUILD.md)를 따른다. 출력은 별도 임시 경로에 쓴다.

```bash
set -eu
npm ci
node -p "require('playwright/package.json').version"
export QA_CHROMIUM=/usr/bin/chromium F06_CHROMIUM=/usr/bin/chromium
OUT=$(mktemp -d)
BASE=5b8e074de79aa9631eeead5bb08ea74959c8e7b9
BEFORE=85a849ddde112ecd09a3bce156297bdb13edab08
GAME=07d11b5b104e19cb538d11394137a8e1372bbdf7
git show "$BASE:index.html" > "$OUT/79.html"
git show "$BEFORE:index.html" > "$OUT/before.html"
git diff --exit-code "$GAME" -- . ':(exclude)docs'
npm run check
node rust-core/build.mts --check
```

### 성능 비교

다른 브라우저 시험과 병행하지 않는다. 측정용 페이지에서는 물과 번개에 같은 룬을 장착한다. 마법진 자동 발사 시점은 펼침 후 12틱이다. `--both`가 없는 이전 M5 검사는 자동 발사와 기초 빌드가 다르다. 60개 본 표본을 임의로 선별하지 않고 예열 6회만 분리한다.

```bash
node docs/m5-compare.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/paired.json" --both
node docs/m45-perf.cjs "$OUT/79.html" "$OUT/acceptance.json"
if node -e 'process.exit(require(process.argv[1]).offDeltaP95 > .10 ? 0 : 1)' "$OUT/acceptance.json"
then
  M45_PAIR=1 node docs/m45-perf.cjs "$OUT/79.html" "$OUT/off-pair.json"
fi
```

측정은 `Performance.prototype.now`를 직접 호출해 가상 60Hz 시계와 분리한다. `frameMs`는 한 틱과 실제 그리기 후 픽셀 한 개를 읽기까지, `submitMs`는 그중 픽셀 읽기를 시작하기 전까지다. 재시작에서 별도로 기록한 18개의 `updateMs`는 이 프레임 시간에 더하지 않는다. 프레임 단위 전체 기록과 정리 후 카운터는 `devices.{pc,touch}.{restart,continuous}`에 있다. 원자료를 이용한 그래프는 `node docs/combined-qa/plot.cjs`로 재생성한다.

### 별도 WebGL 계측

GPU 구간 분리는 WebGL 2의 `EXT_disjoint_timer_query_webgl2`를 사용한다. 인접한 그리기 호출 사이의 시간을 측정하므로 주변 작업이 일부 포함될 수 있다. 쿼리 자체의 비용도 있다. 전체 프레임과 p95에는 이 계측 결과를 섞지 않는다. 최초 진단용 `scope.json`, `grass-scope.json`, `cull-scope.json`은 이전 빌드와 채택하지 않은 두 중간 실험의 기록이다. 최종 비교는 아래 추적으로 재현할 수 있다.

```bash
node docs/combined-profile.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/trace-before.json"
node docs/combined-profile.cjs "$OUT/79.html" index.html "$OUT/trace-after.json"
node docs/combined-gpu.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/gpu.json"
node docs/combined-field-image.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/image.json"
node docs/combined-field-image.cjs "$OUT/79.html" "$OUT/before.html" "$OUT/extra-images.json" --more
```

`combined-gpu`는 룬과 지면만 별도 렌더 타깃에 그린다. 활성 행렬·색·투명도는 실제 GL 버퍼를 읽어 CPU의 값과 비교한다. `combined-field-image`는 카메라·날씨·난수·가상 시각을 맞추고 전체 필드 프레임버퍼를 비교한다. DOM은 연구실·필드 검사에서 별도로 확인한다. 확장 검사는 기본 다섯 장면을 포함한다. 중복 장면을 합산하지 않는다.

### 플레이와 회귀

플레이는 일회용 브라우저 문맥으로 실행한다. 독립 Worker가 다른 빌드로 교체되면 원격 검사는 해당 revision과 해시에서 멈춘다. HTTP 프록시를 사용하는 환경에서는 원격 확인 명령에 Node `--use-env-proxy`를 추가한다.

```bash
mkdir -p "$OUT/field" "$OUT/ui"
node docs/m45-preview.cjs "$GAME"
M45_OUT="$OUT/field" PREVIEW_URL=https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/ node docs/m45-field.e2e.cjs
SHOTS="$OUT/ui" node docs/m45-ui.cjs
node docs/m45-save.cjs "$OUT/79.html"
node docs/m45-roundtrip.cjs
git show 29eb71e699224351cfbeb2d830297e1b8de5c913:index.html > "$OUT/legacy.html"
node docs/title-transfer.js "$OUT/legacy.html"
node docs/chain-field.e2e.cjs
node docs/terrain-field.e2e.cjs
node docs/runes-field.e2e.cjs
node docs/chain.test.mts
node docs/terrain.test.mts
node docs/m5-rules.cjs
node docs/m5-mesh.cjs
M45_LOG="$OUT/plays.json" node docs/m45-play.test.js
```

WS1 이전 시험은 Playwright의 기본 Chromium 경로를 사용한다. 이 환경에서는 해당 경로에 시스템 Chromium을 연결했다. 이 시험의 과거 주소 요청은 브라우저에서 가로채 로컬 빌드로 응답한다.

기존 인계패킷의 `legacy` 폴더를 사용할 수 있을 때에는 `PACKET`을 압축 해제한 디렉터리의 절대 경로로 지정한다.

```bash
REPO=$(pwd)
mkdir -p "$OUT/trials" "$OUT/matrix"
node docs/runes.test.cjs
node docs/rune-trials.cjs "$PACKET/legacy" "$OUT/trials"
for f in actual.json boundaries.json matrix-free.json
do
  cmp "$PACKET/legacy/expected/$f" "$OUT/trials/$f"
done
(cd "$OUT/matrix" && SURIMA="$REPO" node "$PACKET/legacy/qa/matrix.cjs")
cmp "$PACKET/legacy/expected/matrix.csv" "$OUT/matrix/matrix.csv"
```
