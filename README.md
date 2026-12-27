# 수리마 (Surima)

[필드 사냥 본편](https://surima.aldol.app/) · [별도 모드 프리뷰](https://surima-modes-preview.aldol-lab.workers.dev/) ·
[마을 상점·대장간 프리뷰](https://surima-village-preview.aldol-lab.workers.dev/?v=d1792395) · [마탑 성장과 장비 이용법](docs/GROWTH.md)

## 개발 기준

수리마의 기본 플레이는 필드 사냥이다. 신규 콘텐츠와 밸런스, UI, 성능은 필드에서 탐험하고 사냥해 재료를 모은 뒤 마을 공방에서 마법을 만들고 장착하는 흐름을 기준으로 설계하고 검증한다.

- 본편의 모험 시작은 필드에 바로 진입한다. 마을 공방은 필드 안에서 유지한다.
- 던전 모험, 자유 모드, 침략 모드, 독립 연금술 공방은 별도 프리뷰에서만 제공한다. 프리뷰의 비교용 필드와 본편은 저장 공간이 분리된다.
- 본편 변경은 `node docs/title-field.js`로 진입과 복귀를 확인한다. 저장 변경은 `node docs/title-transfer.js`, 모드 공용 기능 변경은 `node docs/title-modes.js`로 함께 확인한다. [검사와 저장 이전 안내](docs/TITLE_TRANSFER.md)

[이전 Pages 주소](https://mabeobsa-saendeubagseu.pages.dev/)의 기록은 자동으로 옮겨지지 않는다. 이전 주소에서 저장 코드를 내보낸 뒤 본편의 저장 이전 메뉴로 불러올 수 있다.

## 필드 사냥

마을 공방에서 마법을 만들고 장착한다. PC는 WASD 이동, Shift 블링크, 1~4 마법 선택, F 가르기, 마우스 왼쪽 버튼으로 시전한다. 휴대폰에서는 왼쪽 조이스틱으로 이동하고 오른쪽 마법 버튼을 끌어 조준한 뒤 놓는다.

## 별도 모드 프리뷰

`node tools/preview-modes.js modes.html`로 별도 실행판을 만든다. 이 파일에서 모드 선택을 열면 아래 시험 모드를 쓸 수 있다. [진입과 저장 안내](docs/TITLE_TRANSFER.md)

- **이동** WASD · **시점** 마우스 (PC) / 가상 조이스틱 + 드래그 (모바일)
- **주문 선택** 1–8 또는 하단 아이콘 탭 · **시전** 클릭 / 꾹 누르면 차지
- 모바일: 시전 버튼을 누른 채 끌면 차지하면서 조준할 수 있다
- **가르기(8)** 누른 채 선을 긋고 놓으면 그 선대로 건물이 갈라진다 (모바일은 화면 드래그, 시점은 오른쪽 아래 버튼)
- **R** 되돌리기 (부서진 건물 복원)
- 프리뷰에서 **자유 모드**와 **침략 모드**를 고른다. 침략 모드는 세 웨이브 동안 집을 지킨다 (`docs/INVASION.md`)
- **연금술 공방**(시험판)에서 원소·형태·재료로 마법을 만들고, 네 개를 골라 침략에 가져간다 (`docs/WORKSHOP.md`)
- **던전 첫 방**(기둥 홀)에 공방의 마법 넷을 들고 들어가 떼 여덟을 쓰러뜨린다 (`docs/DUNGEON_ROOM.md`)

### 주문 (P0 7종)

| 주문 | 조합 | 효과 |
| --- | --- | --- |
| 불꽃탄 | 불 | 폭발 + 연소 번짐 |
| 물보라 | 물 | 밀치기 + 소화 |
| 바람칼 | 바람 | 베기 |
| 바위 던지기 | 흙 | 포물선 중량탄 |
| 증기 폭발 | 불+물 | 광역 밀치기 + 구름 |
| 불폭풍 | 불+바람 | 이동하는 불 토네이도 |
| 용암 분출 | 불+흙 | 분출 + 용암 웅덩이 |

### 시그니처 (P1)

| 주문 | 조합 | 효과 |
| --- | --- | --- |
| 가르기 | 바람+바람 변형 | 시간을 멈추고 그은 선의 평면대로 건물을 절단 → 두 덩어리로 분리·붕괴 |

자세한 기획은 [`docs/spell-list.md`](docs/spell-list.md) 참고.

## 물리 — Rust + WASM

건물 파괴 물리는 Rust 코어(`house-core`) 하나가 맡는다. `index.html` 안에 WASM이 base64로 내장돼 있다.
WASM을 쓸 수 없는 환경에서는 게임을 시작하지 않고 이유를 적은 안내 화면을 띄운다.

- `rust-core/` — Rust 소스 (의존성 0개, `opt-level = 3`)
- `house.wasm` — 릴리스 빌드 (`SHA-256 a3289ed6…8c1e2e`)
- `wasm-core.js` — wasm-bindgen 없는 수제 파사드
- `invasion-rules.js` — 침략 모드의 규칙(웨이브·몬스터·점수). 화면도 물리도 모르는 순수 JS
- `workshop-rules.js` — 공방의 규칙(부품 표·조합·재료·저장 코드). 화면도 물리도 모르는 순수 JS
- `dungeon-rules.js`, `dungeon-view.js` — 던전 첫 방의 규칙과 화면·소리
- `src/` — 타입스크립트로 쓴 필드의 규칙과 화면. `node rust-core/build.mts --scripts`가 `index.html`에 담는다
- `docs/BUILD.md` — 빌드와 시험: 준비, 명령, 타입스크립트가 들어가는 방법
- `docs/JOURNEY.md` — 메뉴: 가방, 마법책, 의뢰, 지도와 길찾기, 도감, 캐릭터, 설정. 첫 안내와 저장도
- `docs/SENSE_MAP.md` — 필드의 적의 눈과 귀, 숨을 곳, 미니맵: 하는 법, 정한 값, 기준별 결과, 미검증 항목
- `src/spell-sfx.ts`, `src/spell-sounds.ts` — 고른 마법 효과음 12개를 트는 곳과 그 소리 (`docs/SFX.md`)
- `src/music.ts`, `music/` — 배경음악 세 곡. 게임이 열린 뒤 따로 받는다 (`docs/MUSIC.md`)
- `docs/SPELL_VFX.md` — 마법 그림의 공용 부품: 속성과 형태의 표 두 개, 새 속성을 더하는 법, 잰 값, 폰에서 재는 법
- `docs/DUNGEON_ROOM.md` — 던전 첫 방: 하는 법, 바퀴마다 고친 것, 폰에서 프레임 재는 법, 미검증 항목
- `docs/WORKSHOP_NEO.md` — 공방 새 화면과 3D 모션: 화면, 모션, 부품 표와 잠금, 시험, 확인하지 못한 것
- `docs/WORKSHOP.md` — 연금술 공방 시험판 M3a: 하는 법, 쏠림 측정, 문서와 다른 점, 미검증 항목
- `docs/INVASION.md` — 침략 모드 M1: 규칙, 코드 지도, 수용 기준별 측정, 미검증 항목
- `docs/CORE.md` — 코어 구조·빌드·회귀 시험·미검증 항목 (`docs/baseline/`에 저장한 기준값과 1e-6으로 비교)
- `docs/INTEGRATION.md` — 본편 통합 때의 계획서 (지난 기록)
- `docs/CLEAVE.md` — 가르기 구현·테스트·측정·미검증 항목
- `docs/MOBILE_OPT.md` — 모바일 최적화 작업 기록 (근거 수치 · 실기기 확인 체크리스트 · 미검증 항목)

## 배경 — 마이크로복셀

초원의 풀·꽃·덤불·버섯·조약돌·소나무 숲·언덕·화단은 마이크로복셀 장식이다.
언덕 표면 복셀과 화단 3,140개는 **파괴 가능** — 주문에 맞아 날아가고,
R 되돌리기로 복원된다. 파괴 카운터는 건물 441개 + 복셀 3,140개 = 3,581개 합산
(모바일은 복셀 밀도 55%라 441 + 2,169 = 2,610).

## 실행

정적 파일 하나라 웹 서버만 있으면 된다:

```sh
python3 -m http.server
# → http://localhost:8000/index.html
```

또는 Cloudflare Pages에 `index.html`과 `music/` 폴더를 함께 배포하면 된다. `music/`이 없어도 게임은 돌고 배경음악만 나지 않는다.

## 이전 개발 기록

초기 마법사 샌드박스는 **Small Magic** (@blendi, patch.gg)에서 영감을 받아 원소 조합을 실시간 주문으로 구현했다. 아래 항목은 초기 단계의 작업 기록이다.

- P0 7종, 모바일 터치, 그래픽 설정(기기에 저장), Rust 물리, 마이크로복셀 배경, 화려한 스킬 모션
- 모바일 최적화(`mobile-opt`): 낭비 제거·터치 보강·설정 저장·시작 시점 — 실기기 측정은 아직 (`docs/MOBILE_OPT.md`)
- P1 가르기(`cleave-p1`): 구현·자동 테스트 완료, 실기기 확인과 독립 QA는 아직 (`docs/CLEAVE.md`)
- 침략 모드 M1(`m1-first-invasion`): 구현·자동 시험 완료, 실기기·재미 확인과 독립 QA는 아직 (`docs/INVASION.md`)
- 연금술 공방 시험판 M3a(`workshop-m3a`): 구현·자동 시험 완료, 실기기·재미 확인과 독립 QA는 아직 (`docs/WORKSHOP.md`)
- 던전 첫 방(`dungeon-first-room`): 구현·자동 시험 완료, 실기기 프레임과 재미 확인, 독립 QA는 아직 (`docs/DUNGEON_ROOM.md`)
- 적의 눈과 미니맵 F2(`claude/jolly-brown-3920ue`): 구현·자동 시험 완료, 실기기·재미 확인과 독립 QA는 아직 (`docs/SENSE_MAP.md`)
- P1 남은 것: 나머지 융합 7종
- P2: 번개·얼음 원소 확장
