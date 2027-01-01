# 빌드와 시험

폰이 받는 것은 `index.html` 하나다. three.js, 물리 코어(WASM), 규칙과 화면 스크립트가 모두 그 안에 글자로 들어 있다.
원본은 따로 두고, 아래 명령이 원본을 `index.html`에 다시 담는다.

## 준비

| 도구 | 판 | 쓰는 곳 |
| --- | --- | --- |
| Node | 22.18 이상 | 빌드와 시험. 이 판부터 `.ts`와 `.mts`를 그대로 읽는다 |
| Rust | `rust-core/rust-toolchain.toml`에 적힌 판 | 물리 코어. rustup이 알아서 받는다 |
| TypeScript | `package-lock.json`에 적힌 판 | 타입 검사와 변환 |
| Playwright와 크로미움 | — | `docs/*.e2e.*`를 돌릴 때만 |

```sh
npm ci          # 처음 한 번. 타입스크립트를 받는다
```

`package.json`과 `node_modules`는 빌드에만 쓴다. 게임에는 들어가지 않는다.

## 명령

```sh
node rust-core/build.mts             # 전부: cargo test → WASM → 타입 검사 → index.html
node rust-core/build.mts --scripts   # Rust를 고치지 않았을 때. 몇 초면 끝난다
node rust-core/build.mts --check     # 고치지 않고, 원본과 index.html 안의 것이 같은지만 본다
npm run check                        # 타입 검사만
```

**타입이 하나라도 틀리면 `index.html`을 건드리지 않고 멈춘다.** 마지막 줄에 `index.html`의 크기와 SHA-256이 나온다.

## 타입스크립트는 어떻게 들어가나

- 새 파일은 `src/`에 타입스크립트로 쓴다. 있던 자바스크립트 파일은 손댈 때 하나씩 `src/`로 옮긴다. 옮기는 커밋에서는 동작을 바꾸지 않는다.
- 파일 하나가 `<script>` 하나가 된다. 차례는 `rust-core/scripts.mts`의 `SCRIPTS`에 있다. 새 파일을 넣을 때는 이 표와 `index.html`에 자리를 하나씩 더한다.
- 파일마다 `export default` 하나로 내보낸다. 게임에서는 그것이 표의 전역 이름(`FieldRules` 같은 것)이 된다. `import`는 앞서 담긴 스크립트의 전역 이름으로 바뀐다. 묶어 주는 도구(번들러)는 쓰지 않는다.
- 셰이더는 `.glsl` 파일로 두고 `import`한다. 빌드가 글자로 넣는다.
- 정해진 데이터는 `.json` 파일로 두고 화면 파일이 `import`한다. 규칙 파일은 데이터를 인자로 받는다. Node와 빌드가 JSON을 부르는 문법이 달라서다.
- 글꼴은 `.woff2`를 `import`하면 base64 글자로 담긴다(`rust-core/scripts.mts`).
- Node가 바로 읽을 수 있는 문법만 쓴다(`enum`, `namespace`는 안 된다). 그래서 Node 시험은 빌드 없이 원본을 바로 부른다.

설정은 셋이다.

| 설정 | 보는 파일 | 엄격함 |
| --- | --- | --- |
| `tsconfig.json` | 규칙, 새 파일, 빌드 | `strict` |
| `tsconfig.tests.json` | `docs/*.mts` 시험 | 없는 이름과 틀린 인자는 잡는다. 타입을 적지 않은 곳은 넘어간다 |
| `tsconfig.views.json` | 옮겨 온 화면 파일. 게임에 담을 자바스크립트도 이 설정으로 만든다 | 시험과 같다 |

본편(`index.html`)의 변수와 함수는 `src/globals.d.ts`에 적어 둔 것만 쓸 수 있다. 본편 자체는 아직 자바스크립트라, 거기서 이름을 바꾸면 이 파일도 고쳐야 한다.

## 시험

```sh
node docs/<이름>.test.js   또는  node docs/<이름>.test.mts    # Node만으로 돈다
node docs/<이름>.e2e.js    또는  node docs/<이름>.e2e.mts     # index.html을 크로미움에서 연다
```

`unsupported.e2e.js`는 다른 e2e와 함께 돌리지 않고 따로 돌린다.

### 장비 성장 C안

Node 22.18 이상에서 `npm ci`, `npm run check`, `npm run scripts`, `node rust-core/build.mts --check`를 실행한 뒤 다음을 돌린다. 브라우저는 full.yml과 같은 Playwright 1.63.0과 Chromium을 쓴다. 전역 설치 시 `export NODE_PATH="$(npm root -g)"`로 경로를 지정한다.

```bash
set -e
node --test docs/{equipment,reward-recovery,growth,growth-defense,forest-loot,forest-boss,forest-journey,forest-f06,journey,workshop-mats,workshop-elements}.test.mts docs/workshop.test.js
node --test docs/gear-c*.test.mts
for f in docs/{equipment,equipment-magic,reward-recovery,growth-gates}.e2e.js docs/trial-save.e2e.cjs docs/{mill,forest-f06,workshop-neo}.e2e.mts docs/gear-c*.e2e.*; do
  node "$f"
done
git diff --check
```

- 시험 서버와 합성 저장은 프로필마다 분리한다. 추가 특성은 로컬 게임 주소에 `?gearEvolution=1`을 붙여 검수한다. 기본 설정의 저장과 전투도 따로 검사한다.
- `trial-save.e2e.cjs`는 과거 본편 #75의 `46d2bd9219e4122d4482a73dc750530df326a32b`에서 HTML을 읽는다. 이 커밋이 없는 얕은 복제에서는 같은 원본 파일을 첫 인수로 준다. 파일 해시가 다르면 중단한다.
- `SHOT`을 지정하면 `gear-c.e2e.js`가 비교 화면을, `RESULT`를 지정하면 `gear-c-value.e2e.js`가 측정 CSV와 요약 JSON을 해당 디렉터리에 쓴다. 먼저 출력 디렉터리를 만든다. [검수 조건과 결과](gear-c-results/QA.md)를 참고한다.

### 저절로 도는 시험 (GitHub Actions)

| 파일 | 언제 | 무엇 |
| --- | --- | --- |
| `.github/workflows/quick.yml` | PR에 올릴 때마다 | 타입 검사, Rust 시험, 원본과 `index.html`이 같은지, 단위 시험 |
| `.github/workflows/full.yml` | 하루 한 번(한국 시각 새벽 3시 43분), 손으로 실행할 때, PR에 `full-test` 라벨을 붙일 때 | 화면 시험(`docs/*.e2e.*`) 전부. 시험 파일마다 따로 돈다 |

하루 한 번과 손으로 실행하기는 `full.yml`이 기본 브랜치(`main`)에 있어야 된다. 그 전에는 라벨을 쓴다. 다시 돌리려면 라벨을 뗐다 붙인다.
