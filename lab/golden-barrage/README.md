# 황금 마법진 집중 포격 시험장 (V1~V4)

기획: PR #84의 `docs/vfx-golden-barrage/ATHENA.md`. 여기 있는 것은 **시각 효과뿐**이다. 피해·마나·획득·저장·지형은 건드리지 않고, 본편 `index.html`에는 들어가지 않는다.

## 열어 보기

```sh
node lab/golden-barrage/tools/build.mts          # lab/golden-barrage/dist (커밋하지 않는다)
npx http-server lab/golden-barrage/dist          # 아무 정적 서버나 된다. /vfx/ 를 연다
```

`dist/index.html`은 본편과 바이트가 같고, `dist/vfx/`에 시험장이 있다. 저장은 `surima:golden-barrage:` 접두사를 달아 본편과 나눈다.

| | PC | 폰 |
| --- | --- | --- |
| 시전 / 중단 | 7 / 8 | 시전 단추 / 조절판의 중단 |
| 시점 (내 시점 → 측면 → 정면 → 위) | 9 | 조절판 |
| 멈춤 | 0 | 조절판 |
| 조절판 | Esc 또는 조절 단추 | 조절 단추 |
| 나가기 | Esc → 게임의 나가기 | 메뉴 → 나가기 |

`?at=plain|tower|ruin|wood`로 설 자리를 고른다.

## 짜임

| 파일 | 맡은 것 |
| --- | --- |
| `src/arc-score.ts` | V1. 구간·신호·연주. 화면도 원소도 모른다. 한 프레임에 0.1초까지만 나아간다 |
| `src/arc-kit.ts`, `src/shaders/arc-*.glsl` | V2·V3. 층마다 그리기 한 번: 구름·땅·착탄 자국·후프·문양·리본·광선·입자·섬광. 색은 `Palette`로 받는다 |
| `src/arc-barrage-rules.ts` | V4의 배치와 시각. 순수 함수. 시드가 같으면 결과가 같다 |
| `src/arc-barrage.ts` | V4의 그림. `draw(t)`가 시각만 보고 그리므로 끊거나 되감아도 남는 것이 없다 |
| `src/arc-host.ts` | 필드에 얹고 떼는 자리. 빛·어둠·눕는 풀을 덧쓰고 다음 프레임 앞에서 되돌린다 |
| `lab/golden-barrage/` | 시험장: 조절판, 여는 화면, 빌드, 문양 그림 |

문양 그림은 `tools/seal-art.mts`가 수리마의 룬으로 그린다. `--check`를 붙이면 커밋된 그림과 같은지 본다.

## 다음 마법에 쓰기 (V5~V8)

1. `ArcScore.compose`로 악보를 쓴다. 구간 이름과 신호는 마음대로 정한다.
2. `ArcKit.make({ seal, runes, detail })`로 층을 만들고 `paint(팔레트, 해)`로 물들인다. 뇌전은 `beams`와 `ribbons`의 흔들림, 해일은 `sheet`의 파동과 `hoops`의 장막(줄 2)이 바탕이 된다.
3. `draw(t, time, { calm, night })`가 `Air`(등불·어둠·눕는 풀)를 돌려주는 객체를 만들어 `ArcHost.begin`에 넘긴다.

지금의 `ArcHost`는 연출을 **하나만** 산다. 복수 시전(V8)은 도구 상자를 나눠 쓰는 일과 품질 예산을 함께 정해야 한다.

## 끄기

- 시험장에서: `__lab.leave()`. 감싼 `FieldView.frame`·`exit`를 되돌리고 자산을 버린다.
- 저장소에서: 이 폴더와 `src/arc-*`, `src/shaders/arc-*`, `docs/golden-barrage.*`를 지우면 끝이다. 본편은 이 파일들을 부르지 않는다.

## 확인

```sh
npx tsc -p lab/golden-barrage                      # 시험장까지 타입 검사
node docs/golden-barrage.test.mts                  # 규칙, 빌드
node docs/golden-barrage.e2e.mts [이름 일부]        # 실제 게임 페이지 (A1~A7)
node lab/golden-barrage/tools/seal-art.mts --check
```
