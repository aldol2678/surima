# 고른 마법 효과음 12개

알돌이 고른 소리(`wizard-sfx-v1.zip`, SHA-256 `a867d173…bc8e5c`)를 마법의 발사음과 착탄음으로 쓴다. 아직 쓸 수 없을 때에는 예전의 코드 소리가 난다.
**실제로 어떻게 들리는지는 확인하지 못했다.** 크기와 시작점은 파형을 재서 정한 값이다.

## 어디서 부르는가

| 소리 | 본편 주문 | 공방 마법 |
| --- | --- | --- |
| `cast_projectile` | 불꽃탄·바위 던지기·증기 폭발을 쏠 때 | 탄을 쏠 때 |
| `cast_blade` | 바람칼을 쏠 때 | 칼날을 쏠 때 |
| `cast_whirlwind` | 불폭풍을 부를 때 | 회오리를 부를 때 |
| `cast_burst` | (없음) | 솟음을 부를 때. 0.6초 뒤에 솟으면서 착탄음이 난다 |
| `impact_fire` `water` `wind` `earth` `steam` `lava` | 맞을 때. 물보라와 용암 분출은 바로 맞으므로 쏠 때 | 성질별로 맞을 때, 회오리는 부를 때도 |
| `impact_firestorm` | 불폭풍을 부를 때 | 폭풍 성질 |
| `cleave` | 선을 긋고 놓을 때 | 같음 |

- 본편·침략·사격장은 `index.html`의 `spellSfx(이름, 대신할 소리)`, 던전 첫 방과 들판의 착탄은 `dungeon-view.js`의 `boom`이 부른다.
- `SFX.boom`과 다른 코드 소리는 고치지 않았다. 부르는 쪽만 바꾸어서, 건물 덩어리가 떨어지는 소리와 집이 무너지는 소리는 그대로다.
- 지팡이 끝이 번쩍이는 짧은 소리(던전·들판의 `castFlash`)도 그대로 함께 난다.

## 화면과 맞추기

재 보니 두 소리가 늦게 커진다. `src/spell-sfx.ts`의 `MIX`에 있는 `skip`이 앞을 건너뛴다. 0으로 바꾸면 처음부터 난다.

| 소리 | 가장 큰 때 | 화면 | 건너뛰는 길이 | 고친 뒤 |
| --- | --- | --- | --- | --- |
| `impact_firestorm` | 0.4~0.55초 | 착탄 섬광 0초 | 0.35초 | 0.05~0.2초 |
| `cast_whirlwind` | 0.6초 | 회오리가 다 자라는 데 0.25초 | 0.3초 | 0.3초 |

## 겹침, 첫 터치, 대신 나는 소리

- 같은 소리는 0.06초 안에 다시 틀지 않는다. 같은 소리 셋, 모두 열까지만 함께 나고, 넘치면 가장 오래된 것을 짧게 줄여 끈다.
- 브라우저는 첫 터치 전에 소리를 막는다. 시작 단추를 누를 때 소리 장치를 만들고 12개를 푼다. 다 풀리기 전, 풀다가 실패한 소리, 소리 장치가 멈춰 있는 동안은 코드 소리가 맡는다.
- 이 판에는 소리 끄기나 음량 설정이 없다. 고른 소리는 코드 소리와 같은 출구(`Stage.bus() || ac.destination`)로 나간다. 설정을 만들 때 `audio()`를 막거나 이 출구를 줄이면 둘 다 따른다.

## 빌드와 시험

```sh
node docs/sfx/import.mts wizard-sfx-v1.zip   # 묶음 → src/spell-sounds.ts (해시가 다르면 멈춘다)
node rust-core/build.js                      # 타입스크립트의 타입을 지우고 index.html에 담는다 (Node 22.13 이상)
node docs/sfx.e2e.mts                        # 부르는 자리, 대신 나는 소리, 겹침, 첫 터치
```

`index.html`이 약 0.47MB 커졌다. 소리가 그 안에 들어 있어 따로 올릴 파일은 없다.
빌드는 타입을 지우기만 하고 검사하지 않는다. F2 브랜치의 `build.mts`(타입 검사 포함)와 합칠 때에는 `rust-core/scripts.mts`의 `SCRIPTS`에서 `wasm-core.js`, `invasion-rules.js`, `workshop-rules.js` 다음에 `src/spell-sounds.ts`(`SpellSounds`), `src/spell-sfx.ts`(`SpellSfx`), `src/music.ts`(`Music`)를 차례로 넣는다.
