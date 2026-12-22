# 물리 코어: Rust 하나로 (rust-core-only)

기준은 `world-renewal` `babf763`. 물리는 Rust(WASM) 하나만 계산하고, 화면·입력·연출은 JS가 맡는다.
자동 시험과 헤드리스 측정까지만 한 상태다. 실기기 확인과 독립 QA는 아직이다(맨 아래 "미검증").

## 누가 무엇을 하나

원칙은 하나다. **매 프레임 도는 물리는 Rust, 시전 순간 한 번 하는 계산과 메시를 만드는 계산은 JS.**

| Rust (`rust-core/src/`) | JS (`index.html`) |
| --- | --- |
| `physics.rs` 블록 솔버: 충돌·지면·마찰·지지 붕괴·수면 (이번에 고치지 않음) | 렌더링, 입력, UI, 소리, 입자 |
| `body.rs` 가르기 덩어리 강체: 절단면 받침, 지면 접촉, 순차 임펄스 | 가르기에서 한 번 하는 일: 선 → 평면, 절단 기하, 단면 메시, 무엇이 한 덩어리인지, 처음 속도 |
| `game.rs` 조각 상태: 재고정(건드리지 않은 조각을 제자리에), 지지대가 무너졌는지 판정, 덩어리 이동·해체, 땅에 파묻힌 조각 들어 올리기 | 주문이 어느 조각을 얼마나 미는지, 되돌리기 연출 |
| | 연소·번짐, 언덕·화단 복셀, 발사체·플레이어 이동 (아래 "후속 항목") |

조각 번호와 블록 번호는 항상 같다. 난수는 Rust가 만들지 않고 JS가 넘긴다(시드를 고정하면 결과가 재현된다).
받침 목록(무엇이 무엇을 받치는가)은 배치를 만들 때와 자를 때 한 번씩 JS가 계산해 넘기고, 매 프레임 그것을 보고 판정하는 일은 Rust가 한다.

### 절단 기하(`CleaveCore.split`·`fitPair`)를 JS에 남긴 이유

옮기는 쪽도 따져 봤고, 재 보니 옮길 이유가 없었다. 시전 1회의 시간 구성(헤드리스 Chromium, 9회 중 뒤 7회 중앙값, ms):

| 장면 (잘린 조각) | 전체 | 절단 기하 | 단면 메시 만들기 | 무엇이 베이는지 | 묶기·강체 만들기·나머지 |
| --- | --- | --- | --- | --- | --- |
| 수평 (15) | 3.2 | 0.9 | 0.5 | 0.4 | 1.1 |
| 대각선 (34) | 5.5 | 2.0 | 1.1 | 0.4 | 1.5 |
| 수직 (12) | 2.1 | 0.8 | 0.3 | 0.3 | 0.7 |

- 시전할 때 한 번뿐이라 프레임마다 드는 비용은 0이다. 없앨 수 있는 최대치가 시전 1회 0.8~2.0 ms다.
- 입력(메시의 면)도 출력(새 메시의 면·단면 표시·법선)도 JS의 three.js 것이다. 옮기면 길이가 제각각인 다면체를 양쪽으로 직렬화해야 하고, 조각의 겉모습 자료가 두 벌이 된다.
- 결과가 물리에 들어가는 부분(상자·질량·꼭짓점·단면)은 숫자로 이미 넘어간다.

나중에 매 프레임 자르는 주문이 생기거나 물리 없이 서버에서 절단을 재현해야 하면 다시 따져 볼 만하다.

### ABI v3

문자열이나 객체는 넘기지 않는다. 길이가 있는 자료는 f64 버퍼 하나(`tw_buf`)에 써 두고 바로 다음 호출이 읽는다. 함수별 설명은 `rust-core/src/lib.rs`에 있다.

| 묶음 | 함수 |
| --- | --- |
| 블록 (v2와 같음. 기준값 비교가 이것으로 솔버를 직접 돌린다) | `tw_abi_version` `tw_init` `tw_step` `tw_block_count` `tw_block_get` `tw_impulse` `tw_reset` `tw_layout` `tw_explode` `tw_knockback` `tw_erupt` `tw_set_block` |
| 조각 | `tw_pieces_clear` `tw_piece_set` `tw_piece_hull` `tw_piece_scale` `tw_piece_place` `tw_piece_disturb` `tw_supports` `tw_pieces_step` `tw_pieces_calm` `tw_pieces_reset` `tw_piece_get` |
| 덩어리 | `tw_chunk_new` `tw_chunk_drop` `tw_chunk_release` `tw_chunks_step` `tw_chunk_get` |
| 버퍼 | `tw_buf` |

한 프레임: `tw_chunks_step` → 부딪히거나 멈춘 덩어리마다 JS가 연출을 하고 `tw_chunk_release` → `tw_pieces_step`(솔버 → 보이는 자세 → 재고정) → 바뀐 조각을 화면에 반영.

`body.rs`의 식은 JS에 있던 순서 그대로다. `Math.hypot`은 V8과 같은 방식(최댓값으로 나누고 카한 보정으로 합산)으로 옮겼다. 단순한 `sqrt(x²+y²+z²)`로 바꾸면 마지막 자리가 달라진다.

## 기준값과 회귀 시험

코드를 바꾸기 전의 결과를 `docs/baseline/`에 저장했고, 이후의 모든 결과를 이 값과 비교한다. 허용 오차는 예전 Rust ↔ JS 패리티와 같은 1e-6이다.
매 틱 상태를 이어 붙인 해시도 함께 저장해, 저장 지점 사이까지 비트가 같은지 알려 준다.

| 묶음 | 내용 |
| --- | --- |
| `core` | 집 110블록 300스텝, 탑 12블록 120스텝, 들판 441블록 60스텝 (예전 패리티 시험과 같은 스크립트·시드) |
| `body` | 가른 덩어리 강체 33개의 궤적. 입력도 함께 저장했다 |
| `play-spells-a/b` | 실제 게임에서 주문 7종 × 짧은 차지·풀차지, 각각 R 복원까지 |
| `play-cleave` | 가르기 수평·대각선·수직, 각각 R 복원까지 |
| `play-mix` | 나는 덩어리를 다시 자르기, 덩어리에 증기 폭발+용암, 벌어지는 집에 불폭풍, 부서진 집을 가르기. 각각 R 복원까지 |

```sh
node docs/regression.test.js      # 코어·강체 (Node만, 약 1초)
node docs/regression.e2e.js       # 게임 전체 (playwright + chromium, 약 1분)
node docs/unsupported.e2e.js      # WASM을 못 쓰는 환경의 안내 화면
node docs/cleave.test.js; node docs/cleave.e2e.js     # 가르기
node rust-core/build.js --check   # 소스 빌드 == house.wasm == index.html 내장본인지 확인만
node rust-core/build.js           # Rust를 고친 뒤: 시험 → 빌드 → house.wasm과 index.html 내장본 갱신
```

`house.wasm`을 바이트까지 재현하려면 컴파일러가 같아야 해서 `rust-core/rust-toolchain.toml`에 1.99.1로 고정했다.

## WASM을 쓸 수 없을 때

JS 폴백은 없앴다. 물리 코어가 준비되기 전에는 시작 버튼이 눌리지 않고, 준비에 실패하면 이유와 할 일을 적은 안내 화면이 뜬다.

| 원인 코드 | 언제 |
| --- | --- |
| `unsupported` | WebAssembly가 없는 브라우저, iOS 차단 모드 |
| `blocked` | 페이지의 CSP가 WASM 실행을 막음 |
| `corrupt` | 내장된 코어가 잘렸거나 WASM이 아님 |
| `version` | ABI 버전이 다르거나 필요한 함수가 없음 |
| `load` | 내장 데이터를 읽지 못함, `wasm-core.js`가 실행되지 않음 |
| `crashed` | 게임 도중 코어가 멈춤(WASM trap). 게임을 세우고 처음부터 다시 시작하게 한다 |

## 의도적으로 달라진 곳

| 무엇 | 전 | 후 | 이유 |
| --- | --- | --- | --- |
| 되돌리는 도중 시전 | 이미 제자리에 온 조각이 잠깐 '날아간 조각'으로 세어짐(집에 폭발: 카운터 0 → 80 → 되돌리기가 끝나면 원래 값) | 되돌리기가 끝날 때까지 0 | 되돌리는 동안만 쓰이던 옛 JS 물리(LEGACY)의 `activate()`가 상태를 바꾸고 있었다. 조각 위치와 되돌리기가 끝난 뒤의 결과는 같다 |
| 코어 로딩 중 시작 | 옛 JS 물리로 시작됨 | 준비될 때까지 시작 버튼이 잠김 | 물리 엔진이 하나다 |
| 엔진 전환 버튼 | 있음 | 없음 | 전환할 엔진이 없다 |
