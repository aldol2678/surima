# 데이터 — 스킬은 JSON으로 관리한다

**정해진 것**(알돌, 2026-12-23): 스킬 데이터는 JSON 파일로 관리한다. "스킬은 sql로 관리하는게 낫겠지"라는 물음에 아테나가 JSON을 추천했고, 알돌이 "응, 넣어줘", "제이슨으로 하자"라고 답했다.

파일을 어떻게 나누고 필드를 어떻게 부를지는 이 문서에서 채운 **[보충]** 이다. 지금 있는 파일은 기획용이고 **게임은 아직 읽지 않는다.**

## 무엇을 어디에 두나

| 두는 곳 | 담는 것 | 이유 |
| --- | --- | --- |
| **JSON** | 속성, 형태, 재료, 레벨, 스탯, 서클, 직업과 갈래, 이름 붙은 마법 | 숫자와 글을 코드 없이 고친다. 바뀐 줄이 GitHub에 그대로 보인다 |
| **코드** | 부품을 합쳐 마법을 만드는 규칙, 성질과 반응이 일어나는 방식 | 규칙은 표로 적기 어렵고 자동 시험이 필요하다 |
| **저장하지 않음** | 조합한 결과의 피해, 마력, 범위 | 조합이 9천만 가지다. 쏠 때 그 자리에서 계산한다 |
| **SQL (나중에)** | 계정, 마법 코드 공유, 순위표 | 서버가 필요해질 때 쓴다. 이번 계획에는 서버가 없다([결정 목록](PLAN_DECISIONS.md) 19번) |

플레이어가 만든 마법은 결과가 아니라 **부품의 id**만 저장한다. 지금 공방의 저장과 공유 코드도 이렇게 되어 있다(PR #9). 그래서 숫자를 고치면 이미 만든 마법도 새 숫자를 따른다.

## 파일

| 파일 | 담긴 것 | 항목 수 |
| --- | --- | ---: |
| [elements.json](plan-data/elements.json) | 속성 41과 예전 섞임 3, 날씨 4, 보류한 장비 속성 참조 6 | 54 |
| [forms.json](plan-data/forms.json) | 형태 8, 조작 7 | 15 |
| [materials.json](plan-data/materials.json) | 재료 6(지금 4, 새로 2) | 6 |
| [circles.json](plan-data/circles.json) | 레벨 45, 스탯 24, 서클 9 | 78 |
| [classes.json](plan-data/classes.json) | 직업 5와 숨은 전직 1, 갈래 10 | 16 |
| [spells.json](plan-data/spells.json) | 이번 성장 대상 146종과 보류한 장비 주문 12종 | 158 |
| [skill-tree.json](plan-data/skill-tree.json) | 공통 특기 9와 직업·갈래 변경 시험 16 | 25 |
| [equipment.json](plan-data/equipment.json) | 일반품 24종, 깃든 장비 6종, 보스 전용 9종의 등급·스탯·옵션·획득·강화 규칙 | 39종 |
| [qa-visual-checks-c1-c2.json](plan-data/qa-visual-checks-c1-c2.json) | `s001~s035`의 화면 동작 | 35 |
| [qa-visual-checks-c3.json](plan-data/qa-visual-checks-c3.json) | `s036~s056`의 화면 동작 | 21 |
| [qa-visual-checks-c4-c6.json](plan-data/qa-visual-checks-c4-c6.json) | `s057~s120`의 화면 동작 | 64 |
| [qa-visual-checks-c7-c9.json](plan-data/qa-visual-checks-c7-c9.json) | `s121~s158`의 화면 동작 | 38 |

화면 검사 파일명은 **처음 분류한 마법 id 구간**을 유지한다. 예를 들어 `s036` 가르기의 화면 검사는 `c3`에 남아 있고 현재 사용 조건은 6서클이다. 시전 조건은 `spells.json`의 `circle` 값을 따른다. 장비 속성 참조와 장비 주문은 기존 id를 유지하기 위해 남겼다.

[장비 설계안](PLAN_EQUIPMENT.md)의 [도감과 확률·강화 계산기](equipment.html)는 별도 기획표인 `equipment.json`을 쓴다. 상점과 대장간에서 쓰는 재료 8종은 게임 PR #62 기준이다. 위 `materials.json`은 초기 공방 기획표다.

처음 측정한 여섯 파일(속성·형태·재료·서클·직업·마법)을 합쳐 약 178 KB이고, 압축하면 약 41 KB다(측정). 이 컨테이너에서 모두 읽어 들이는 데 1 ms가 걸리지 않았다(Node, 200번의 가운데 값 0.5 ms). 폰에서는 재지 않았다.

## id의 규칙

1. **한 번 붙인 id는 바꾸지 않고, 지운 것의 id를 다시 쓰지 않는다.** 이름은 마음대로 바꿔도 된다. 저장과 공유 코드가 이름이 아니라 id를 가리키기 때문이다.
2. 부품은 짧은 영어 이름을 쓴다: `fire`, `bolt`, `stone`. **지금 코드의 성질 7, 형태 4, 재료 4는 쓰던 이름 그대로다**(PR #12의 `workshop-rules.js`와 대조함).
3. 마법은 `s001`부터 센다. 번호는 순서일 뿐이고 서클이나 세기를 뜻하지 않는다. 새 마법은 `s159`부터 붙인다.
4. 다른 항목을 가리킬 때는 이름이 아니라 id를 쓴다.
5. 파일마다 `dataVersion`이 있다. 필드의 뜻이 바뀌면 올리고, 옛 저장을 읽는 규칙을 함께 넣는다.

SQL로 옮길 때는 id가 그대로 표의 열쇠가 된다.

## 성장 기획표

[성장 설계안](PLAN_PROGRESSION.md)의 [미리보기](progression.html)는 레벨·스탯·서클과 직업·마법·특기 표를 함께 읽는다. 실행 방법과 검사 명령은 [미리보기와 검증](PLAN_PROGRESSION.md#미리보기와-검증)에 있다.

| 표 | 필드와 연결 |
| --- | --- |
| circles `levels` | 레벨 순서대로 누적 XP 하한을 적는다. 1레벨은 0, 45레벨은 16,000이다. `xp10`은 실제 경험치의 10배를 정수로 저장한다 |
| circles `attributes` | 스탯별 `key`, `name`, `group`, 한 점당 `step`, 단위 `unit`, 점수 한도 `cap`, `icon`, `desc`. 남은 점수는 `레벨 − 1 − 배분한 점수`다 |
| circles `circles` | `minLevel`은 승급 시험을 볼 수 있는 레벨이다. `test`는 목표, `retest`는 직업이나 갈래를 바꾸는 원칙이다. 시험을 통과해야 서클이 오른다 |
| skill-tree `techniques` | `id`, `name`, `circle`, `parent`(첫 특기는 null, 후속은 부모 특기 id), `learn`(사냥 중 행동), `effect`(하나만 적용) |
| skill-tree `trials` | `id`는 직업이나 갈래 id, `loan`은 대여할 마법 id 목록, `goal`과 `short`는 첫 변경과 복귀 목표다. 직업 마법은 기존 마법표의 소속과 서클로 나눈다 |

예를 들어 `xp10 = 5310`이면 누적 531 XP로 10레벨, 총 9점이다. 2서클인 캐릭터가 3서클 시험에 합격하면 서클 값만 바뀌고 531 XP와 총 9점은 유지된다.

## 마법의 필드

마법서의 항목이 어느 필드로 가는지 적었다. [마법서](PLAN_SPELLBOOK.md)의 이름 아래에 있는 `s001` 같은 번호가 id다.

| 마법서의 항목 | 필드 | 값 |
| --- | --- | --- |
| 번호 | `id` | `s001`~`s158` |
| 이름 | `name` | 글. 임시 이름이다 |
| 서클 | `circle` | 1~9 |
| 속성 | `elements` | 속성 id의 배열. 겹침 마법과 두 직업 속성 마법은 여럿이다 |
| (공방에서 넣는 순서) | `recipe` | 기본 속성 id를 넣는 순서대로 1~3개. 이 순서로 넣으면 이 속성이 나온다. 공방에서 섞지 않는 마법은 `null` |
| 형태 | `form` | 형태 id |
| 쓰는 사람 | `access` | `basic` 기본, `mix` 조합, `item` 장비 전용(보류), `weather` 날씨, `class` 직업, `branch` 갈래, `origin` 원소의 길 |
| 〃 | `class`, `branch` | 직업과 갈래의 id. 누구나 쓰면 `null` |
| 마력 | `mana` | 숫자 |
| (가르기의 게이지) | `gauge` | 마력 대신 게이지를 쓰면 `true`. 지금은 가르기 하나뿐이다 |
| 시전, 재사용 | `castSec`, `cooldownSec` | 초. 재사용 없음은 0 |
| 직접 피해 | `damage` | 숫자. 직접 피해가 없으면 0 |
| 〃 | `damageTier` | `none` 없음, `weak` 약, `medium` 중, `strong` 강, `current` 지금 코드의 값 |
| (수치의 출처) | `valuesFrom` | `PR#9`(지금 값)이나 `proposal`(제안) |
| 적에게, 지형에 | `foe`, `ground` | 글 |
| 날씨 | `weather` | `rain`, `drought`, `gale`, `cold`마다 글. 없는 날씨는 달라지는 것이 없다는 뜻이다 |
| 보임과 소리 | `look` | 글 |
| 조작 | `control` | 조작 id: `aim` 겨눠 쏘기, `place` 자리 잡기, `draw` 긋기, `pick` 짚기, `pick-two` 두 번 짚기, `instant` 바로, `recast` 다시 누르기 |
| 얻는 법 | `learn` | 글 |
| 어울리는 연계 | `combos` | 마법 id의 배열 |
| 폰 | `phone` | `light` 가벼움, `medium` 보통, `heavy` 무거움. 예상이다 |
| 폰 대책 | `phoneHow` | 글. 가벼움은 `null`일 수 있다 |

### 예시

```json
{
  "id": "s001", "name": "불꽃탄", "circle": 1,
  "elements": ["fire"], "recipe": ["fire"], "form": "bolt",
  "access": "basic", "class": null, "branch": null,
  "mana": 10, "gauge": false, "castSec": 1.15, "cooldownSec": 0,
  "damage": 60, "damageTier": "current", "valuesFrom": "PR#9",
  "foe": "맞은 자리에서 터지고 2.4초 동안 탄다.",
  "ground": "나무와 지붕에 불이 붙어 4초 뒤부터 버티는 힘이 줄어든다. 돌은 그을리기만 한다.",
  "weather": {
    "rain": "불이 붙지 않고 그을음만 남는다",
    "drought": "옆 나무로 번진다",
    "gale": "바람이 부는 쪽으로만 번진다",
    "cold": "언 벽에 맞으면 금이 한 단계 간다"
  },
  "look": "복셀 불덩이가 부풀었다 꺼지고 불붙은 조각이 튄다. 낮은 폭발 뒤 타닥거림.",
  "control": "aim", "learn": "처음부터 안다.",
  "combos": ["s006", "s023"],
  "phone": "light", "phoneHow": null
}
```

## 나머지 파일의 필드

| 파일 | 필드 |
| --- | --- |
| elements `elements` | `id`, `name`, `group`(`basic` 기본, `mix` 조합, `legacy-mix` 예전 섞임 셋, `item` 장비 전용(보류), `class` 직업), `recipe`(섞는 두 속성), `gear`(깃든 장비), `class`, `branch`, `foe`, `ground`, `bestWeather`, `phone`, `phoneHow` |
| elements `weathers`, `gear` | `id`, `name`, 장비는 `element`도 |
| forms `forms` | `id`, `name`, `workshop`(공방에서 고를 수 있나), `built`(지금 코드에 있나), `does` |
| forms `controls` | `id`, `name` |
| materials `materials` | `id`, `name`, `built`, `path`(가는 길에 넣으면), `end`(끝에 넣으면), `cost`(대신 치르는 것. 새 재료 둘은 아직 정하지 않아 `null`). B3에서 더할 것: `kind`(종류: `herb` 약초, `ore` 광물, `wood` 목재, `beast` 짐승), `from`(얻는 길. 여럿: `hunt`, `crush`, `weather`, `life`), `use`(쓰는 곳. 여럿: `brew` 연금술, `smith` 대장간) |
| circles `circles` | `id`(서클), `minLevel`(시험에 필요한 레벨), `maxElements`(섞는 수), `forgeStage`(벼리기 단계), `unlocks`, `test`(승급 시험), `retest`(전직한 뒤 바꾸는 시험. 3서클의 직업 바꾸기와 6서클의 갈래 바꾸기 둘, 나머지는 `null`) |
| classes `classes` | `id`, `name`, `hidden`, `element`(첫 직업 속성), `circle`(전직하는 서클). 숨은 전직은 `master`도 |
| classes `branches` | `id`, `name`, `class`, `element`(둘째 직업 속성), `circle`, `master`(9서클의 이름) |

```json
{"id": "steam", "name": "증기", "group": "legacy-mix", "recipe": ["fire", "water"]}
{"id": "meteor", "name": "낙성술사", "class": "gravity-mage", "element": "star", "circle": 6}
```

두 줄은 필드 몇 개만 보인 것이다.

## 글과 규칙을 잇는 일

`foe`, `ground`, `weather`는 사람이 읽는 글이다. **이것만으로는 게임이 움직이지 않는다.** 마법을 실제로 만드는 단계에서 그 마법에 `effects`를 더한다. 성질과 반응의 이름과 숫자를 적은 목록이고, 코드가 읽는 것은 이쪽이다.

```json
"effects": [
  {"do": "damage", "radius": 2.7},
  {"do": "status", "status": "burning", "sec": 2.4}
]
```

모양을 보이는 예시다. 쓸 수 있는 `do`의 목록은 F4에서 [성질 일곱과 반응 열둘](PLAN_ELEMENTS.md)을 만들며 정한다. 지금 158가지에 미리 채우지 않는다. 만들어 보지 않은 규칙을 데이터로 굳히면 다시 고치게 된다.

## 만들 때의 약속 (제안)

- **공방의 부품 표는 PR #27에서 옮겼다**(`src/workshop-parts.json`, 커밋 `2807369`, 병합 전). 규칙 파일 `workshop-rules.js`는 아직 자바스크립트다. 아래는 그때의 약속이다.
- **F4에서 시작한다.** `workshop-rules.js`의 성질 7, 형태 4, 재료 4 표를 먼저 JSON으로 옮긴다. 이때 결과가 하나도 바뀌지 않아야 한다. 700가지 조합의 수치와 옛 공유 코드로 확인한다. 이 파일을 손대는 때이므로 [타입스크립트로도 옮긴다](PLAN_QUALITY.md#어떤-언어로-만드나). JSON의 필드는 타입으로 적어 빠진 칸을 빌드가 잡게 한다.
- **게임은 지금처럼 파일 하나로 배포한다.** 규칙 파일이 `index.html` 안에 담겨 있으므로 JSON도 묶을 때 함께 담는다. 폰이 따로 내려받지 않는다.
- 게임에는 만든 마법만 담는다. 나머지는 기획 폴더에 둔다.
- 자동 시험이 막는 것: 겹친 id, 사라진 id, 없는 id를 가리키는 항목, 빈 필드, 범위를 벗어난 숫자, 섞는 순서와 결과가 다른 `recipe`.
- 마법서는 이 데이터에서 만든다. 한쪽만 고쳐 서로 달라지는 일을 막는다.
