# 수리마 · SURIMA

**직접 만든 마법으로 세계를 탐험하는 3인칭 마법 RPG 샌드박스**

[🎮 본편 플레이](https://surima.aldol.app/) · [운영 소스](https://github.com/aldol2678/surima/tree/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad) · [마법 연구실](https://surima.aldol.app/?runes=1) · [연속 주문 시험 P1](https://surima.aldol.app/?runes=1&trial=links&p=1)

PC와 모바일 웹에서 마을, 들판, 골짜기, 금빛 숲을 탐험한다. 사냥과 의뢰로 얻은 재료로 마법을 조합하고, 장비와 기술을 성장시키며 마탑의 새로운 서클과 직업 마법을 개방하는 게임이다.

> 개발 중인 웹 게임이다. 아래 본편 기능은 2026-12-30 기준 운영 소스 `0cb353a`(#81)와 대조했으며, 독립 프리뷰·개발 중 실험은 따로 표시한다.

## 게임의 핵심

| 분야 | 현재 본편 |
| --- | --- |
| 탐험과 전투 | 마을에서 출발하여 필드 사냥, 적의 시야·청각, 미니맵과 길찾기, 의뢰 및 보스 공략. 이끼거인, 물레방아와 금빛 숲 고목 등 지역별 콘텐츠 |
| 마법 제작 | 불·물·바람·흙·번개·얼음의 원소 및 속성, 형태, 촉매 재료를 조합하는 공방. 네 개의 장착 슬롯, 마력·차지·조준과 원소 반응 |
| 성장 | 레벨 45, 서클 9, 스탯 24종. 마탑 9층과 직업별 스승, 전직·승급 시험, 마력 절약 강화. 성장 데이터의 주문 164종은 조건별 잠금과 실험 대여를 포함 |
| 장비와 경제 | 장비 39종(6개 부위, 5개 등급), 골드와 전리품, 루미의 상점, 단우의 대장간, 최대 +3 강화 |
| 세계 상호작용 | 건물 파괴, 지면 파임, 가뭄·강풍·한파·국지 날씨, 물·얼음·번개·불의 환경 반응 및 지형 효과 |
| 편의성 | 마법책·가방·장비·도감·지도·캐릭터·설정, PC 키 설정, 모바일 터치와 버튼 배치, 기존 진행 저장·복구 |

### 플레이의 흐름

1. 시작 화면에서 **새로운 모험** 또는 **이어하기**로 필드에 들어간다.
2. 탐험하며 재료, 골드, 경험치를 모으고 보스와 의뢰에 도전한다.
3. 마을 공방에서 마법을 만들고 장착하며, 상점·대장간에서 장비를 구하고 강화한다.
4. 마탑에서 스탯을 배분하고 서클 승급·전직 및 주문 전수를 진행한다.
5. 연구실에서 룬, 원소 연쇄와 새로운 조합을 실험한 뒤 마을에서 실전에 적용한다.

## 마법 연구실 · M1~M5

- **M1~M3.3:** 행동 8종(직진, 추적, 왕복, 공전, 분열, 부착, 파동, 순간이동), 발동 조건 8종, 효과 형태 6종을 조합하는 보조 룬. 원소 잔흔 12쌍의 반응, 조준·범위 예고, 실험 및 비교 기능.
- **M3.4:** 포위전, 추격전, 돌파전, 원소 연쇄전, 자유 실험전 등 5개 시험장. 연구용 대여 주문과 실전 장착·보상은 분리된다.
- **M4:** 적중·무적중 등의 조건에 따른 후속 주문 예약과 연속 시전.
- **M5:** 젖음·연소·결빙·전도·방화선 등 환경 및 지면 상호작용.

M4·M5는 운영에 반영되어 있지만 **실전 설정은 기본 꺼짐**이다. 마을에서 마법 연구실 → 연계 → 내 주문으로 맞추기 → 적용 순서로 설정한다. 시험장과 대여 주문은 본편 자원이나 보상을 변경하지 않는다.

[룬 시스템 명세](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/RUNES-M123.md) · [마법 활용 시험장](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/M34.md) · [M4·M5 검수 기록](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/combined-qa/README.md) · [#81](https://github.com/aldol2678/surima/pull/81)

## 조작

| 동작 | PC | 모바일 |
| --- | --- | --- |
| 이동·시점 | WASD / 마우스 | 왼쪽 조이스틱 / 화면 드래그 |
| 마법 선택·시전 | 1~4 / 좌클릭(길게 누르면 차지) | 마법 버튼 선택, 끌어 조준 후 놓기 |
| 블링크 | Shift | 블링크 버튼 |
| 상호작용 | E | 화면 안내 버튼 |
| 성장·장비·의뢰·지도 | U / I / J / M | 성장·장비·메뉴·미니맵 |

[상세 메뉴·조작 안내](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/JOURNEY.md) · [마탑·서클·전직과 장비](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/GROWTH.md) · [금빛 숲 의뢰와 보상](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/GOLDEN_FOREST.md)

## 본편과 개발 프리뷰

| 상태 | 콘텐츠 |
| --- | --- |
| **운영 본편** | 필드 사냥, 성장·장비, 금빛 숲, 마탑, M1~M5 마법 연구실 — [플레이](https://surima.aldol.app/) |
| **별도 모드 시험판** | 자유 모드, 침략 모드, 독립 공방, 던전 첫 방 — [프리뷰](https://surima-modes-preview.aldol-lab.workers.dev/) |
| **개발·실험** | 비행 마법 F1~F3 및 F3.5 — [#74](https://github.com/aldol2678/surima/pull/74), [#76](https://github.com/aldol2678/surima/pull/76) |
| **개발·검증 중** | 로딩 예산, 월드 스트리밍, 침수서고 확장 계획 및 첫 이동 계측 — [#82](https://github.com/aldol2678/surima/pull/82), [#83](https://github.com/aldol2678/surima/pull/83) |
| **연출 실험** | 황금 마법진 집중 포격 — [#84](https://github.com/aldol2678/surima/pull/84), [#85](https://github.com/aldol2678/surima/pull/85); 빙결 3종 — [#86](https://github.com/aldol2678/surima/pull/86), [#87](https://github.com/aldol2678/surima/pull/87), [#88](https://github.com/aldol2678/surima/pull/88) |

프리뷰와 운영판은 주소별로 브라우저 저장 공간이 분리된다. 이전 페이지의 진행을 이어가려면 **설정 → 저장 → 코드 복사** 후 본편 저장 이전 화면에서 불러온다. 불러오기는 현재 진행을 대체하므로 먼저 기존 코드도 보관할 것. 룬·연속 주문의 별도 설정은 이관 대상이 아니므로 마을에서 재설정해야 한다.

[타이틀과 저장 이전 안내](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/TITLE_TRANSFER.md)

## 기술과 소스 구조

- Three.js / WebGL 기반 실시간 화면과 3인칭 카메라.
- Rust + WebAssembly(`house-core`) 건물 파괴 물리. WASM 미지원 환경은 이유를 표시하며 시작을 막는다.
- TypeScript와 JSON으로 관리하는 필드, 성장, 장비, 주문, 지형 및 UI 규칙. 규칙과 화면을 분리해 검사한다.
- 마이크로복셀 배경, 프로시저럴 연출, 마법 효과음과 배경음악.
- 정적 `index.html`에 엔진·WASM·화면·규칙을 포함하며 `music/`의 배경음악은 실행 후 별도 로딩한다.

현재 본편 소스는 [`ark/title-save-preview-1226`](https://github.com/aldol2678/surima/tree/ark/title-save-preview-1226) 브랜치에서 제공한다. 기본 `main`에는 초기 샌드박스 프로토타입이 남아 있으므로, 최신 기능을 빌드하려면 아래 브랜치를 사용한다. 운영 배포는 기본 브랜치의 초기 HTML을 가리키지 않는다.

```sh
git clone --branch ark/title-save-preview-1226 https://github.com/aldol2678/surima.git
cd surima
python3 -m http.server 8000
# 브라우저: http://localhost:8000/
```

### 개발·검사

Node.js 22.18 이상, Rust 도구체인, TypeScript가 필요하다. 브라우저 검사는 Playwright/Chromium을 사용한다.

```sh
npm ci
npm run check
node rust-core/build.mts             # Rust + WASM + 타입스크립트 + HTML
node rust-core/build.mts --scripts   # 스크립트만 갱신
node rust-core/build.mts --check     # 원본과 HTML 일치 여부 검증
```

[빌드 및 QA 안내](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/BUILD.md) · [물리 코어](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/CORE.md) · [효과 연출](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/SPELL_VFX.md) · [모바일 최적화](https://github.com/aldol2678/surima/blob/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad/docs/MOBILE_OPT.md)

### 검증 범위

운영 #81은 M4·M5 통합 후보의 룬 판정·시험장·저장 왕복·전투 초기화·브라우저 회귀를 검사한 뒤 반영했다. 소프트웨어 렌더러에서 얻은 성능 수치는 실제 하드웨어 GPU나 휴대폰의 FPS로 해석하지 않는다. 실기기·새로운 기능의 출시 검증은 각각 해당 PR의 확인 범위를 참고한다.

---

## 초기 프로젝트

초기 마법사 샌드박스는 **Small Magic** (@blendi, patch.gg)에서 영감을 받아 다양한 원소 조합과 실시간 파괴 물리를 구현하는 독립 프로토타입으로 시작했다. 현재는 수리마라는 이름의 필드 RPG로 확장 중이다.

**최근 README 갱신 기준:** 2026-12-30 · 운영 소스 [`0cb353a`](https://github.com/aldol2678/surima/commit/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad)
