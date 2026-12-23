# 마법 VFX: 시험장과 게임에 붙이는 방법

시험장은 `lab/spell-vfx/spell-vfx-lab.html` 하나로 돈다. **게임에는 아직 붙이지 않았다.** 이 문서의 3~5절은 F2가 끝난 뒤 붙일 사람을 위한 안내이고, 거기 적은 이음 코드는 게임에서 돌려 보지 않은 초안이다.

## 1. 나눈 방법

| 맡는 쪽 | 정하는 것 | 파일 |
|---|---|---|
| 성질 7 | 색, 입자, 착탄, 남는 흔적, 빛, 착탄 소리의 이름 | `src/engine/data.ts`의 `ELEMENTS` |
| 형태 4 | 입자가 태어나는 자리, 나가는 쪽, 크기, 몸의 모양, 발사와 비행 소리의 이름 | `src/engine/form.ts`의 `FORMS` |
| 엔진 | 다섯 단계의 차례, 줄이는 단계, 빛, 번쩍임 제한 | `src/engine/engine.ts` |

성질 표의 한 줄은 "심에서 불꽃 몇 개"처럼 **자리의 이름**만 말하고, 그 자리가 어디인지는 형태가 정한다. 그래서 7 × 4 = 28가지를 따로 적은 곳이 없다(`tools/rules.test.js`가 확인한다). 새 성질이나 형태는 표에 한 칸을 더하면 나머지와 저절로 짝지어진다. 가르기는 `cleaveAim` / `cleaveCut`로 따로 있다.

입자는 태어날 때 한 번만 적고, 움직임은 그래픽 칩이 식으로 셈한다. 입자 그림 여덟 모양(불꽃·연기·불티·물방울·잎·돌조각·번개·고리)은 네 장씩 한 장에 코드로 그린다(`atlas.ts`). 색은 색띠 텍스처에서 읽는다.

## 2. 엔진의 약속

`dist/spell-vfx.js`는 전역 `THREE`만 있으면 되고, 전역 `SpellVfx`를 만든다. 페이지 요소를 건드리지 않는다.

```js
const fx = new SpellVfx.SpellFx({ tier: phone ? 2 : 3 }); scene.add(fx.group);
fx.setLight(amb, sunDir, sun);                       // 세상의 빛 (Vector3 셋)

// 매 프레임
fx.hero(x, y, z, 0.62);                              // 주인공 가슴. 카메라와 사이에 온 입자가 비켜 준다
fx.warnings([{ x0, z0, x1, z1, r }]);                // 적의 예고 자리, 많아야 넷. 다음에 부를 때까지 이어진다
fx.gather({ prop, form, c, tip, feet, dir, aim, r }); // 모으는 동안. 끝나면 fx.gather(null)
fx.update(wdt, dt);                                  // wdt 게임 시간, dt 진짜 시간

// 일이 생겼을 때
fx.launch({ prop, form, c, tip, dir });
const k = fx.craft({ prop, form, c, pos, vel, size, grow, wait }); // pos와 vel은 매 프레임 읽는다. 사라질 때 k.stop()
fx.impact({ prop, form, c, at, r, dir, surface: 'grass' | 'stone', size });
fx.cleaveAim({ at, n, from, half, c }); fx.cleaveCut({ at, n, from, half, c, surface });
```

- 읽어 쓰는 값: `fx.feel.hold`(멈칫, 초), `fx.shakeAt(t)`(화면 높이의 몫), `fx.feel.fov`(더할 화각), `fx.feel.drain`(가르기 때 빠지는 색 0~1).
- 끄기: `fx.opts = { shake, flash, freeze }`.
- 살짝 쏘면(`c` 0.95 미만) 멈춤·흔들림·화각이 없다. 가득이면 0.06초 멈추고, 잇달아 맞아도 0.5초에 한 번만 멈춘다.
- 번쩍임은 1초에 세 번까지다. 넘치면 색은 남기고 흰 심만 뺀다.
- 난수는 엔진 안의 씨앗 있는 난수(`rng.ts`)만 쓴다. 쏘는 동안 `Math.random`을 부르지 않는다. **다만 `new SpellFx()`는 three.js가 물체 이름표(UUID)를 만들며 `Math.random`을 쓴다.** 들판·던전에 처음 들어갈 때 만들고, 자유 모드에서는 만들지 않아야 `regression` 기준값이 그대로다.

## 3. 게임에 이을 자리

줄 번호는 `action-blink` bf12271 기준이다.

| 게임이 부르는 곳 | 지금 하는 일 | 바꿀 것 |
|---|---|---|
| `dungeon-view.js:370` `fxReady` | 빛 네 칸과 효과 층을 만든다 | 여기서 `SpellFx`를 한 번 만든다. `U.uL`, `U.uLc`를 엔진의 것과 함께 쓴다 (4절) |
| `dungeon-view.js:650` `castFlash` (`index.html:3164`) | 발사의 번쩍임 | `fx.launch` |
| `dungeon-view.js:636` `dress` (`index.html:4669`) | 날아가는 것에 옷을 입힌다 | `fx.craft`. 값은 `u.den`의 `kind, pos, vel, size, grow, wait` 그대로다 |
| `index.html`의 `dropCraft(u)` | 사라진 것을 치운다 | `u.vfx.stop()`을 부를 길이 하나 필요하다 |
| `dungeon-view.js:588` `splash` (`index.html:4595`) | 착탄 | 그림은 `fx.impact`. 소리 `BOOM[prop]`, 진동 `buzz`, `lowSteam`은 남긴다 |
| `dungeon-view.js:915` `effects` (`field-view.js:495`) | 매 프레임 | `drawCraft`와 `stepGather`의 그림 대신 `fx.gather`, `fx.hero`, `fx.warnings`, `fx.update` |
| `dungeon-view.js`의 `pool`, `field-view.js:403~404` | 용암 웅덩이, 들판의 `dress`/`splash` | 웅덩이의 피해와 시간은 게임 것이다. 엔진의 용암 흔적이 웅덩이보다 먼저 사라지지 않는지 본다 |
| `view.time`, `K.hold / kick / quake / dim` | 멈칫·화각·흔들림 | `fx.feel`에서 받는다. 두 곳이 함께 흔들지 않게 한쪽만 쓴다 |

이음 코드의 뼈대(초안, 게임에서 확인하지 않음):

```js
function dress(u, kind, cast, o) {
  u.den = { kind, plan: cast.plan, ...o }; if (u.mesh) u.mesh.visible = false;
  u.vfx = fx.craft({ prop: cast.plan.prop, form: kind, c: cast.c, pos: o.pos, vel: o.vel, size: o.size, grow: o.grow, wait: o.wait }); return u;
}
function splash(cast, at, r, size, dir) {
  fx.impact({ prop: cast.plan.prop, form: cast.plan.form, c: cast.c, at, r, dir, size, surface: here.grassAt && here.grassAt(at.x, at.z) ? 'grass' : 'stone' }); // grassAt은 새로 만들 물음이다
  /* 소리 BOOM, 진동, 첫 타격 표시(castOf)는 지금 것 그대로 */
}
```

순서는 **착탄 → 비행 → 모으기 → 가르기**가 안전하다. 하나씩 바꾸고 그때마다 `field.e2e`와 `dungeon.e2e`를 돌린다. 던전은 천장과 벽이 가까우므로 증기와 솟음의 크기를 따로 봐야 한다. 시험장은 들판만 본다.

## 4. 빛과 풀

- 빛: 엔진은 `fx.u.uL / uLc`의 1~3번 칸에 마법의 빛을 적는다. 0번은 지팡이 자리로 비워 둔다. 게임도 같은 네 칸을 쓰므로(`dungeon-view.js:461`, `:901`, `field-land.js:433`) 매 프레임 1~3번을 옮겨 적으면 땅과 풀이 같은 빛을 받는다. 게임의 `lights`에 다른 빛(횃불, 우두머리)이 있으면 세 칸을 나누는 규칙이 필요하다.
- 풀이 눕고 타는 자국: 엔진은 `fx.grassA / grassB`(여덟 자리)에 자국을 적는다. 풀 셰이더가 읽게 하려면 `field-land.js`에 몇 줄이 필요하다. 시험장은 게임 파일을 고치지 않으려고 `src/lab/stage.ts`의 `patchLand`에서 셰이더 글자를 바꿔 넣는다. `bentAt(p)` 함수와 풀잎의 키·색 세 줄을 `field-land.js`에 바로 적으면 된다. 붙이지 않아도 바닥의 흔적 그림은 그대로 나온다.
- 적의 예고: 게임의 바닥 표시(`quads`)를 효과보다 나중에 그리고(`renderOrder` 6), 그 자리를 `fx.warnings`로 알려 준다. 엔진은 두 가지를 한다. (1) 화면에서 예고를 가리는 입자·기둥·돌을 옅게 하거나 줄인다(`warn.glsl`의 `seeWarn`). 예고 위에 선 것만이 아니라 카메라 쪽에서 앞을 막은 것도 비킨다. (2) 효과가 예고를 덮는 동안에만 둘레에 짙은 테두리를 두른다(`engine.ts`의 `guard`, `renderOrder` 5, 그리기 한 번). 둥근 예고는 풀도 함께 눕힌다. 덮지 않을 때의 예고는 게임 그림 그대로다. 풀이 눕는 것은 바로 위의 풀 셰이더를 붙여야 보인다.

## 5. 소리를 붙일 자리

`fx.onCue = (e) => …`가 `{ t, stage, name, prop, form, c, x, y, z }`를 준다. 소리는 넣지 않았다.

| 단계 | 이름 | 때 (그 단계가 시작된 뒤) |
|---|---|---|
| 모으기 | `gather.<성질>`, `gather.full` | 0초, 다 모인 순간 |
| 발사 | `cast.<형태>` | 0초 |
| 날아감 | `fly.<형태>` | 0.02초 (솟음은 0초) |
| 착탄 | `hit.<성질>`, `hit.<성질>.tail` | 0초, 0.12초 |
| 흔적 | `trace.<성질>` | 0.5초 |
| 가르기 | `cleave.aim`, `.cut`, `.still`, `.slide`, `.trace` | 겨눌 때, 0초, 0.08초, 0.3초, 0.75초 |

성질은 `fire water wind earth steam storm lava`, 형태는 `bolt blade whirl erupt`이다. 시험장의 **더 보기 → 소리 자리**를 켜면 이름이 화면에 뜬다.

## 6. 값

**클라우드 컴퓨터에서 잰 값이다. 실제 폰의 값은 없다.** 여기에는 그래픽 칩이 없어 그래픽 시간과 프레임 수는 재지 못했다. 브라우저 시계의 눈금이 0.1 ms라 평균을 함께 적는다. 겹쳐 쏘기는 28가지를 0.11초마다 차례로 쏜다. 회오리는 화면에 다섯까지라 1초에 약 7.6발이다.

| 무엇 | 프로세서 평균 | 느린 5% | 그리기 | 가장 많을 때 입자 |
|---|---|---|---|---|
| 한 발, 폰 화면 보통 (28가지 가운데 가장 큰 값) | 0.034 ms | 0.1 ms | 5번 | 154 |
| 한 발, PC 화면 높음 (28가지 가운데 가장 큰 값) | 0.029 ms | 0.1 ms | 5번 | 183 |
| 가르기, 폰 / PC | 0.011 / 0.012 ms | 0.1 ms | 4번 | 34 / 41 |
| 겹쳐 쏘기, 폰 화면 보통 | 0.045 ms | 0.1 ms | 8번 | 483 |
| 겹쳐 쏘기, PC 화면 높음 | 0.102 ms | 0.2 ms | 8번 | 902 |
| 겹쳐 쏘기, 지금 게임의 효과 (폰 / PC 화면) | 0.167 / 0.246 ms | 0.4 / 0.5 ms | 3번 | 세지 않음 |

새 효과는 프로세서를 덜 쓰는 대신 그리기가 3번에서 8번으로(적의 예고를 덮는 동안은 9번) 늘고, 반투명 그림이 커서 **그래픽 칩의 칠하는 양은 늘었을 가능성이 크다.** 폰에서 먼저 볼 것은 이것이다. 시험장 화면 전체의 그리기는 겹쳐 쏠 때 폰 화면에서 적의 예고까지 73번이다(예산 120번). 그림 한 장을 만드는 데 처음 한 번 약 0.2초가 걸린다. 폰에서는 더 걸리므로 불러오는 화면 뒤에서 만든다.

| 줄이는 단계 | 조각 | 연기 | 입자 예산 | 빛 | 쓰는 곳 |
|---|---|---|---|---|---|
| 높음 | 1 | 1 | 1,500 | 3 | PC 시작 |
| 보통 | 0.78 | 0.85 | 600 | 3 | 폰 시작 |
| 낮음 | 0.55 | 0.6 | 450 | 2 | |
| 아주 낮음 | 0.34 | 0.4 | 300 | 1 | 그래도 느리면 해상도를 0.75배까지 |

`Governor`가 최근 프레임을 보고 느리면 1초 남짓에 한 단계 내리고, 6초 넘게 넉넉하면 올린다(폰 33.3 ms, PC 17.5 ms). 적의 예고는 어느 단계에서도 줄이지 않는다.

## 7. 다시 만들고 확인하기

```
node lab/spell-vfx/tools/build.js            # 시험장과 엔진 만들기 (Node 22.13 이상)
node lab/spell-vfx/tools/build.js --check    # 올린 파일이 소스와 같은지
node lab/spell-vfx/tools/build.js --types    # 형 검사까지 (tsc 필요)
node lab/spell-vfx/tools/rules.test.js       # 엔진의 약속 13가지 (화면 없이)
node lab/spell-vfx/tools/e2e.test.js         # 시험장 눌러 보기 16가지 (playwright, 약 30초)
node lab/spell-vfx/tools/measure.js [phone]  # 6절의 표
node lab/spell-vfx/tools/film.js <폴더> fire bolt [night] [stone] [warn] [before]   # 연속 화면
```

시험장은 게임 파일 아홉 개를 읽기만 해서 함께 넣는다. **그 파일들이나 `index.html`의 three.js가 바뀌면 `--check`가 "다름"이라고 하는데, 고장이 아니라 다시 만들라는 뜻이다.** 풀 셰이더의 글자가 바뀌어 자리를 못 찾으면 시험장이 열릴 때 오류로 알린다.
