# 빙옥 · 봉인 사슬 시험장 (빙결 2)

《수리마》 본편(`index.html`) 필드 위에서 빙결 2번 — **빙옥(氷獄) · 봉인 사슬** — 을 시험하는 로컬 시험장입니다. PR #85(`f43914c`)의 Arc 마법 틀과 공용 셰이더 문법(`arc-common.glsl`, `arc-mote.glsl`, `arc-flare.glsl`, `arc-score.ts`, `arc-caster.ts`)만 빌려 쓰고, 황금 포격 파일(`arc-kit.ts`, `arc-inlay.ts`, `arc-brick.glsl` 등)은 고치지 않았습니다.

## 열어 보기

```sh
node lab/ice-prison/tools/build.mts          # lab/ice-prison/dist (커밋하지 않는다)
npx http-server lab/ice-prison/dist          # 아무 정적 서버나 된다. /vfx/ 를 연다
```

`dist/index.html`은 본편과 바이트가 같고, `dist/vfx/`에 시험장이 있다. 저장은 `surima:ice-prison:` 접두사를 달아 본편과 나눈다.

| | PC | 폰 |
| --- | --- | --- |
| 시전 / 중단 | 7 / 8 | 시전 단추 / 조절판의 중단 |
| 시점 (내 시점 → 측면 → 정면 → 위) | 9 | 조절판 |
| 멈춤 | 0 | 조절판 |
| 조절판 | Esc 또는 조절 단추 | 조절 단추 |
| 나가기 | Esc → 게임의 나가기 | 메뉴 → 나가기 |

`?at=plain|tower|ruin|wood`, `?grade=low|mid|high`로 자리와 품질을 고른다.

## 연출 (6.5초)

| 때(초) | 보이는 것 |
| --- | --- |
| 0.12 ~ 0.86 | 겨눈 땅에 서리 원이 번짐(육각 테두리·눈꽃 갈래·서리 가루). 하늘이 서늘한 저녁빛으로 가라앉음. 시전자는 지팡이를 쥔 채 왼팔을 앞으로 뻗어 지휘 |
| 0.36 ~ 1.44 | 여섯 자루의 거대한 복셀 얼음 창이 하늘에서 대각선으로 꽂힘(0.86·0.975·1.09·1.205·1.32·1.435초, 차례로 미세한 울림). 땅은 파지 않는다 |
| 1.48 ~ 2.05 | 창 사이로 서리 사슬 9줄(둘레 6 + 가로지르는 3)이 한쪽 끝부터 고리를 이으며 팽팽하게 당겨짐 |
| 1.86 ~ 2.95 | 얇은 결정면(벽 6 + 지붕 세모 6)이 지면의 서리 원 위에 각진 육각 감옥을 이룸 |
| 2.55 ~ 3.92 | 면에 거미줄 균열이 갈래 핏줄과 잔금으로 번짐 |
| 3.92 ~ 4.18 | 숨이 멎음(히트스톱) — 가늘게 떨다가 |
| 4.18 ~ 6.5 | 감옥·사슬·창이 다이아 조각 150개와 소용돌이치는 찬 안개로 부서져 바깥으로 튐. 5.10~6.10초에 1.0초 동안 낮으로 돌아오고, 얼어붙은 서리 원과 내려앉은 다이아 조각·반짝임이 6.5초까지 남음 |

## 파일

| 파일 | 맡은 것 |
| --- | --- |
| `src/arc-prison-rules.ts` | 시각·자리·품질. 순수 함수(시드 고정이면 같은 그림) |
| `src/arc-prison-act.ts` | 몸짓(`Act`: 한 팔 지휘·지팡이)과 화면 울림(`Jolt`) |
| `src/arc-prison-kit.ts` | 층 7개의 도구 상자(`PrisonKit`)와 `ICE` 팔레트 |
| `src/arc-prison.ts` | 그림(`draw(t)`) — 창 벽돌·사슬 고리·결정면·다이아 파편·입자·빛의 눈·서리 원 |
| `src/arc-prison-host.ts` | 필드에 얹는 자리(`ArcPrisonHost`). `arc-host.ts`처럼 `FieldView.frame`을 감쌈 |
| `src/shaders/prison-crystal.glsl` | 반투명 빙정(창 벽돌·사슬 고리·다이아 파편 공용) |
| `src/shaders/prison-pane.glsl` | 결정면(벽 네모·지붕 세모, 자라남·접힘·균열) |
| `src/shaders/prison-sheet.glsl` | 얼어붙은 땅 한 장(서리 원·파동) |
| `lab/ice-prison/` | 이 시험장 |
