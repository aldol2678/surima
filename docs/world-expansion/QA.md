# 검증 절차와 판정

[시작](README.md) · [인수표](acceptance.csv) · [PR 양식](PR.md)

## 기준 재현

Node 22.18 이상. 패킷 재현에는 Node 24.24.0을 썼다. 저장소 루트에서 PACKET을 패킷의 절대 경로로 지정한다. 변경된 후보에서 기준 재현기를 실행하면 원본 해시 검사로 중단된다. 고정 버전은 별도 worktree로 연다.

```bash
set -eu
PACKET="$(pwd)/docs/world-expansion"  # ZIP을 외부에 풀었다면 해당 디렉터리로 바꾼다
BASE=0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad
TMP="$(mktemp -d)"
git worktree add --detach "$TMP/base" "$BASE"
(cd "$TMP/base" && node "$PACKET/baseline.mjs") > "$TMP/observed.json"
diff -u "$PACKET/baseline.json" "$TMP/observed.json"
git worktree remove "$TMP/base"
```

원본 소스가 같아도 Node/zlib 버전에 따라 gzip 바이트는 달라질 수 있다. 해시와 구조값을 우선 확인하고 압축 비교는 같은 버전으로 반복한다. 관측 스크립트는 빌드 원본을 변경하지 않는다.

## 빌드와 회귀

[빌드 문서](../BUILD.md)의 Node, Rust 툴체인, WASM target과 브라우저 환경을 준비한다. 각 구현 PR의 깨끗한 작업 트리에서 실행한다. 실패·미설치를 구분하고 출력을 보존한다.

```bash
set -eu
npm ci
npm run check
# TypeScript 변경분을 내장본에 반영한다. Rust도 수정했다면 npm run build를 대신 실행한다.
npm run scripts
node rust-core/build.mts --check
for t in world route field dig forest-f06 forest-boss forest-loot forest-journey chain terrain reward-recovery
do
  node "docs/$t.test.mts"
done
```

패킷 제작 시 기준 커밋에서 위 for 루프 11개가 모두 종료 코드 0이었다. `node docs/combined-qa/verify.cjs`도 과거 M4·M5 증거를 정상 판독했다. 그 검증기는 기존 HTML에 고정되어 있으므로 새 빌드의 실측으로 사용하지 않는다. 이번 패킷에서 전체 빌드 및 아래 브라우저 묶음을 실행했다고 간주하지 않는다.

브라우저 검사는 Playwright와 호환 Chromium이 필요하다. 저장소 기본 의존성에 포함되어 있지 않다. 각 시험은 별도 프로필로 실행한다. 테스트별 브라우저 경로 처리 방식이 다르므로 환경변수 한 개에 의존하지 않는다.

```bash
set -eu
for t in title-field.js title-transfer.js title-modes.js title-renewal.js sheets.e2e.js m45-field.e2e.cjs
do
  node "docs/$t"
done
# W2/W3 추가 검사
for t in map world world-dig world-weather forest-boss mage-tower
do
  node "docs/$t.e2e.mts"
done
```

HTML만 주입하는 기존 검사는 원본 보존을 검사한다. 추가 HTTP 검사에서 배포 산출물만 제공하고 실제 요청·캐시·응답 형식·오류·첫 입력을 관찰한다. 선행 PR과 후보가 같은 서버 설정을 사용해야 한다. ZIP의 상대 경로 링크는 저장소에서 열 때 원본 문서로 이어진다.

## 성능 시험 제안

- PC 1280×720, 터치 390×844, 작은 화면 320×568과 가로 844×390. 설정, DPR, 브라우저·GPU, 버전과 시드를 고정한다. 시드 11로 시작한다. 오디오 켠 기본 설정을 우선한다.
- 첫 방문은 빈 프로필에서, 재방문은 해당 빌드와 동일한 프로필로 캐시를 유지해 재실행한다. 새 모험과 이어하기는 같은 시점의 테스트 저장으로 구별한다. 원격 서비스나 실제 이용자 저장은 건드리지 않는다.
- PC와 터치 각각 기준·후보를 AB/BA 순서로 교차한다. 아래 수치 판정은 구간별 각 빌드 최소 20회가 모였을 때만 한다. 적으면 탐색용으로 명시한다. 네트워크 제안은 다운로드 10Mbps, 업로드 3Mbps, 지연 80ms다. 로컬 무제한 결과와 섞지 않는다.
- 첫 조작까지는 탐색 시작부터 실제 이동이 반영된 첫 렌더까지다. 해당 시점 이전에 시작한 요청은 이후 완료분까지 별도로 합산한다. HTML·스크립트·WASM·음향·이미지를 모두 포함한다. 캐시 적중·실패·재시도와 헤더 포함 전송량도 별도 기록한다.
- 원시 행에는 빌드 SHA, 환경, 순서, 캐시, 저장 유형, 회차, 첫 표시·버튼·첫 조작·첫 주문 시간, 바이트, 오류, 결과를 기록한다. p95는 오름차순 ceil(0.95×n)번째 값이다. 실패와 시간 초과는 분모에서 숨기지 않는다.
- 같은 60초 동선에서 프레임 간격, 50ms 초과 작업, JS 힙, 렌더러의 텍스처·지오메트리 수, 활성 타일과 대기열을 관찰한다. GPU 동기 읽기는 시간 측정과 분리한다. 10회 왕복 후 동일 지점에서 측정하고 계속 증가하면 할당 원인을 조사한다.

| 비교 | 제안 판정선 |
|---|---|
| W1 대 필드 | 첫 조작까지 압축 본문 중앙값 25% 이상 감소, 첫 조작 중앙값 개선, p95 악화 5% 이내 |
| W2 대 W1 | 기존 지역 프레임 간격 p95 악화 5% 이내, 진입 대기 중앙값 개선 |
| W2 10배 대 1배 | 같은 시작점에서 첫 조작 p95와 안정화 후 메모리 각 10% 이내 증가, 활성 상세 타일 수 상한 유지 |
| W3 대 W2 | 마을 진입 p95 악화 5% 이내, 수렁 전체 선로딩 0건, 필드 경계 추락·중복 지급 0건 |

위 판정선은 PR 검토용 제안이다. 초기 2.5MB, 첫 조작 5초, 재접속 2초, 던전 2초는 장기 목표로 따로 보고한다. 실기기 확인은 별도 허용된 웹 프리뷰에서 Galaxy S24로 진행하며 미실행 시 미실행으로 남긴다. 모의 결과와 합치지 않는다.

## 제출

인수표의 해당 단계와 공통 행을 별도 결과 파일로 복사한다. 행마다 PASS / FAIL / BLOCKED / NOT_RUN 중 하나와 증거 경로를 적는다. 삭제한 시험, 미실행, 선행 버전에서도 재현된 문제를 따로 기록한다. 저장 손상·보상 중복·필수 경로 차단·조작 불능은 차단 사유다. 수치가 미달하면 원인과 재검수 범위를 밝히고 성능 개선으로 표기하지 않는다.
