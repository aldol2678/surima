# 코덱스 실행 지시서 · A · 길찾기 연산 최적화와 10배 월드 사전 검증

aldol2678/surima에서 [계획서](PLAN.md)의 A만 구현하고 별도 한국어 Draft PR 하나를 제출해 주세요. 기존 경로와 잠금 판정을 보존하면서 첫 길찾기의 지형 조사 비용을 낮추고, W2 설계에 필요한 병목을 분리한다.

## 시작

1. [패킷 안내](README.md)대로 문서와 [기준 출력](reference.json)을 확인하세요. 저장소 지침, git status --short --branch, 원격 기준과 열린 PR을 먼저 확인하세요. 같은 구현이 진행 중이면 중복 PR을 만들지 말고 차이를 정리하세요.
2. 기준은 `origin/ark/title-save-preview-1226`입니다. 작성 당시 SHA는 `0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad`입니다. 최신 필드에서 바뀐 규칙을 확인하고 같은 목적의 코드가 없다면 해당 필드를 구현 PR의 base로 삼으세요. 변경 시 기준 SHA, 차이, 영향과 재검 결과를 기록하세요.
3. 새 작업 브랜치 `perf/surima-route-survey`를 사용하세요. main, 문서 PR, 동료 브랜치에 커밋하지 마세요. src/route-rules.ts, 전용 검사와 벤치마크가 중심이다. 필수일 때만 최소한의 호출부와 생성물을 갱신한다. W1과 W2 구현은 포함하지 않는다. 나머지 두 과제의 구현을 전제하지 마세요.

## 구현·검증

[계획서](PLAN.md) 순서로 진행합니다. 실험 수와 목표치는 이번 비교를 위한 제안입니다. 기준을 완화하거나 실패를 지우지 마세요. 아래 명령은 기준판과 후보판을 나눠 실행하고 첫 실패 뒤에도 독립 검사는 계속하세요.

```sh
npm ci
npm run check
node docs/route.test.mts
node docs/world.test.mts
node docs/sense-map.test.mts
node docs/field.test.mts
git diff --check
```

빌드·검사는 docs/BUILD.md를 따르고 깨끗한 작업 트리에서 npm run scripts와 node rust-core/build.mts --check를 실행하세요. 지도는 docs/map.e2e.mts와 docs/sense-map.e2e.mts를 참고하세요. 로컬 HTTP와 새 프로필로 PC 1280×720, 터치 모의 390×844와 844×390을 확인하세요. 모바일 에뮬레이션과 실기기 결과를 구분하세요.

## 제출

- 격자·경로 차이표, 1배·10배 실측 원시 행, 단계별 시간, 지도 조작 전후 화면. 재현 명령, 환경, 실행한 범위와 남은 위험을 정리하세요. 기존 실패와 신규 회귀를 분리하고 [검사 목록](acceptance.json)과 check.mjs를 사용해 근거를 연결하세요.
- 구현 PR 본문에 이 인계 PR 링크, 실제 base/head와 SHA, 변경 경로, 실행법, 검사별 통과·실패·차단·미실행 수, 대표 결과와 한계, 되돌리기 절차를 적으세요. 생성 후 Draft 여부·기준·최신 커밋·변경 파일을 재조회하세요. 쓰기 권한이 없으면 커밋 또는 패치, 검수 결과, 작성한 PR 본문을 반환하세요.
- 기존 저장과 이용자 데이터, 기존 PR, 운영 설정은 유지하세요. 병합, 운영·외부 프리뷰 배포, 유료 실행, 수동 전체 CI 실행, 권한 변경과 외부 메시지 발송은 제외합니다. 토큰·계정·사적 기록은 자료에 넣지 마세요.
