# Codex 작업 지시 · 수리마 Gear C

**목표** — 수리마 본편에 확정된 C안을 구현하고, 기존 세이브 호환과 전투·경제·모바일 검증을 포함한 별도 Draft PR을 연다. 장비 39종의 강화는 캐릭터 여섯 부위별 +20, 유물 9종의 선택 진화는 품목별로 저장한다. 유물 과제는 본편 진행과 강화의 선행 조건에서 제외한다.

## 시작

1. 저장소는 `aldol2678/surima`다. 인계 PR의 head SHA를 먼저 기록한다. 같은 커밋의 [결정 요약](README.md) → [수치·전투](DESIGN.md) → [저장](SAVE.md) → [검수](QA.md)를 읽고 [contract.json](contract.json)을 확인한다. GitHub API나 `git fetch origin refs/pull/<인계 PR 번호>/head`로 가져온 뒤 패킷을 읽어도 된다.
2. 인계 문서의 조사 기준은 `ark/title-save-preview-1226`의 `3f57912c272a29581d5cf99637886879f3943d9e`다. 작업 시점의 최신 본편 브랜치와 관련 PR을 재확인한다. 이 기준의 `main`에는 현행 장비 소스가 없다. 본편이 이동했으면 소스와 병합 이력을 확인해 최신 통합 브랜치에서 시작하고 차이를 기록한다. 다른 작업자의 브랜치를 덮어쓰지 않는다.
3. 최신 통합 브랜치에서 `feat/surima-gear-c-20` 등 새 구현 브랜치를 만든다. 인계 PR의 병합은 선행 조건이 아니다. 미병합일 때는 인계 커밋의 `docs/codex-gear-c/`를 별도의 임시 작업 트리에서 읽고 자동 시험용 자료만 필요한 범위로 사용한다. 구현 PR의 CI가 미병합 파일 경로에 의존하지 않게 한다.
4. 먼저 기존 시험을 실행해 회귀 기준을 남긴다. 아래 세 단계를 한 구현 PR에서 분리된 커밋으로 진행한다. 기존 +3 종속 코드를 검색하고, 기준 브랜치에 새로 들어온 장비·저장·필드 변경을 보존한다.

## 구현 경로

| 단계 | 먼저 볼 위치 | 완료 조건 |
|---|---|---|
| G1 | `src/equipment.json`, `src/equipment-rules.ts`의 valid/bonus/trade/grant, `src/growth-rules.ts`의 fresh/clean, `src/growth.ts`의 hydrate/snapshot, `workshop-rules.js` | 구버전 판독과 v5 범위를 분리. 기존 투자를 보전하고 원자적 부위 강화·금액 미리보기 완성 |
| G1 화면 | `src/equipment-view.ts`, `src/equipment-skin.ts`, `src/workshop-view.ts` | 장비 ID를 직접 단계로 읽는 목록·상세·확인창·보상 토스트를 모두 교체. 등급·주/보조 배분·실효 변화·해금 표시 |
| G2 | `src/growth.ts`의 killReward/loot, `src/journey-rules.ts`의 createRewardStore, 장비 규칙의 loot/trade, 숲·방앗간 승리 경로 | 단련석·처치 보장·선택권·승급권을 한 번만 정산. 중단·재접속·중복 이벤트 시험 |
| G3 | `src/field-view.ts`의 Growth.proc 호출, `src/mill-view.ts`, `src/field-rules.ts`, `src/growth-magic.ts`, `src/equipment-magic.ts` | 기본 효과·과제·추가 효과의 원인 사건을 구분. 3종으로 확인한 후 9종 18갈래 모두 연결 |
| 통합 | `docs/GROWTH.md`, `docs/BUILD.md`, `docs/*.test.mts`, `docs/*.e2e.*` | 실제 규칙 시험과 E2E 추가. 옛 +3 설명·저장 버전·단계 조회를 정리하고 빌드 결과와 소스 일치 확인 |

기존 장비 테이블을 실행 시 단일 기준으로 쓴다. 문서 JSON을 런타임에 가져오지 않는다. `gear[id]`·`forge.length`·`addMainQ`·`v === 4`·`rank`를 검색해 표시·판독·거래·체험·되돌리기를 함께 수정한다. 공방의 다른 제작 강화와 몬스터 AI 과제 C는 건드리지 않는다. 기존 시험은 정책상 달라진 기대값만 근거와 함께 바꾸고 구버전 판독 시험을 남긴다.

## 실행 및 증거

인계 브랜치의 루트에서 Node 22.18 이상으로 다음을 실행한다. `--baseline`은 기존 v4 기준용이다. `--codes`는 실제 WS1 가져오기에 쓸 합성 코드 여섯 개를 JSON으로 출력한다.

```sh
node docs/codex-gear-c/verify.mjs --baseline
node docs/codex-gear-c/verify.mjs --codes
```

구현 브랜치 루트에서는 저장소의 도구 버전과 `docs/BUILD.md`를 따른다. 아래는 Bash 기준이다. 원본을 고치고 `index.html`은 빌드로 갱신한다. Rust 변경이 필요한 경우 저장소의 전체 빌드 절차를 따른다.

```bash
set -e
npm ci
npm run check
npm run scripts
node rust-core/build.mts --check
node --test docs/{equipment,reward-recovery,growth,growth-defense,forest-loot,forest-boss,forest-journey,forest-f06,journey,workshop-mats,workshop-elements}.test.mts docs/workshop.test.js
node --test docs/gear-c*.test.mts
for f in docs/{equipment,equipment-magic,reward-recovery,growth-gates}.e2e.js docs/trial-save.e2e.cjs docs/{mill,forest-f06}.e2e.mts docs/gear-c*.e2e.*; do
  node "$f"
done
git diff --check
```

`docs/gear-c*.test.mts`와 `docs/gear-c*.e2e.*`는 이번 구현에서 신설할 시험이다. Playwright와 Chromium은 기존 `.github/workflows/full.yml`의 버전 및 경로를 참고한다. 로컬 격리 환경의 합성 세이브로 [검수표](QA.md) 전 항목을 실행한다. 자료 검산을 본편 구현 통과로 보고하지 않는다. 실행할 수 없었던 항목은 이유와 남은 영향까지 기록한다.

**제출** — 구현 Draft PR 본문에 인계 PR 링크, 기준/작업 SHA, 변경 범위, 저장 이전과 복구법, 단계별 비용 검산, 진화 54조건, 역전 20쌍의 실측 결과, 검수 증거와 미해결 사항을 남긴다. 구현이 일부면 남은 범위를 표시한다. 인계 PR 자체를 수정·병합하거나 다른 PR을 일괄 병합하지 않는다. 운영 배포, 실사용자 저장 변경, 외부 공지, 유료 실기기 실행은 이번 인계 범위에서 제외한다.
