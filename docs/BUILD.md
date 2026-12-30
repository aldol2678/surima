# 빌드와 시험

기본 빌드는 `index.html` 하나다. 배경음악은 `music/`에서 받는다. three.js, 물리 코어(WASM), 규칙과 화면 스크립트가 모두 그 안에 글자로 들어 있다.
원본은 따로 두고, 아래 명령이 원본을 `index.html`에 다시 담는다.

## 준비

| 도구 | 판 | 쓰는 곳 |
| --- | --- | --- |
| Node | 22.18 이상 | 빌드와 시험. 이 판부터 `.ts`와 `.mts`를 그대로 읽는다 |
| Rust | `rust-core/rust-toolchain.toml`에 적힌 판 | 물리 코어. rustup이 알아서 받는다 |
| TypeScript | `package-lock.json`에 적힌 판 | 타입 검사와 변환 |
| Playwright와 크로미움 | — | `docs/*.e2e.*`를 돌릴 때만 |

```sh
npm ci          # 처음 한 번. 잠금 파일에 지정한 빌드 도구를 받는다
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

## 필드 웹 사본

기본 빌드와 별도로 정적 HTTP용 사본을 만들 수 있다. Node와 npm의 잠금 파일에 지정한 sharp(아이콘 축소)와 Terser(스크립트 축소)를 쓴다. 먼저 내장본을 맞추고 다음 순서로 검사한다.

```sh
npm run scripts
node rust-core/build.mts --check
npm run build:web
node docs/w1-qa/build.mjs
```

`npm run build:web`은 `node tools/build-web.mjs --out dist/web`을 실행한다. 입력은 루트의 `index.html`, `house.wasm`과 `music/`이다. 원본을 쓰지 않고, 저장소 `dist/` 안에서 이 도구가 소유한 출력만 교체한다. 출력 경로에 링크나 관계없는 파일이 있으면 중단한다. 매번 새로 만들며 Git에 넣지 않는다.

| 파일 | 내용 |
|---|---|
| `index.html` | 같은 순서의 인라인 스크립트와 해당 버전의 상대 경로. 열린 탭은 나중에 다른 버전의 매니페스트를 가져오지 않는다 |
| `manifest.json` | 원본·웹 HTML의 크기와 SHA-256, 버전, 키·재생 시간·경로, 자산별 크기와 SHA-256 |
| `assets/{sheets,icons,sounds,music,physics}/<sha256>.<확장자>` | 원본 WebP 시트 234개, 160px WebP 아이콘 7개, MP3 12개, 음악 3곡의 두 형식, 물리 WASM 하나 |
| `_headers` | 정적 호스트용 캐시 규칙 예시. 이 파일을 읽지 않는 호스트에서는 같은 규칙을 별도로 설정한다 |

HTML과 매니페스트는 `Cache-Control: no-cache`로 매번 재검증한다. 해시 파일은 `public, max-age=31536000, immutable`로 유지한다. WASM은 `application/wasm`, WebP는 `image/webp`, MP3·OGG·M4A는 각각 `audio/mpeg`·`audio/ogg`·`audio/mp4`로 응답해야 한다. 정적 파일 누락은 404로 처리한다. 파일 손상, 잘못된 MIME, HTML 폴백은 로더에서도 거른다. 서비스 워커나 외부 계측을 추가하지 않는다.

### 교체와 복구 준비

온라인 배포 명령은 없다. 아래 명령은 검수용 디렉터리만 만든다. 정적 파일을 통째로 교체하는 호스트라면 이전 배포 때 보관한 독립 빌드마다 `--keep`을 한 번씩 지정한다. 첫 전환에서는 생략한다. 각 출력은 비어 있는 새 경로를 선택한다.

```sh
node tools/stage-web.mjs --out dist/next --keep dist/previous
node tools/stage-web.mjs --out dist/rollback --keep dist/previous --rollback
```

- 두 출력 모두 지정한 버전들의 검증된 해시 파일과 기존 탭의 `music/` 경로를 보존한다. 다음 전환에 쓸 독립 출력은 `dist/web`에서 보관한다. 합친 디렉터리를 독립 빌드로 간주하지 않는다.
- 배포가 따로 승인되면 새 자산을 먼저 제공하고 HTML과 매니페스트를 마지막에 교체한다. 이전 HTML을 연 탭이 있을 수 있는 동안 해당 해시 파일을 지우지 않는다. 별도 자산 저장소에서도 같은 순서를 지킨다.
- `--rollback`은 현재 매니페스트의 원본 SHA-256과 루트의 단일 HTML이 일치할 때만 성공한다. 그 파일과 기존 음악 경로를 사용하면 분리 로더가 꺼진다. 브라우저의 저장 데이터는 지우지 않는다. 필수 파일 오류 화면의 ‘다시 시도’는 새로고침하면서 WASM 캐시를 우회한다.

[검수 방법과 결과](w1-qa/README.md)에서 단일 HTML 시험과 실제 HTTP 시험을 따로 확인할 수 있다.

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

### 저절로 도는 시험 (GitHub Actions)

| 파일 | 언제 | 무엇 |
| --- | --- | --- |
| `.github/workflows/quick.yml` | PR에 올릴 때마다 | 타입 검사, Rust 시험, 원본과 `index.html`이 같은지, 단위 시험 |
| `.github/workflows/full.yml` | 하루 한 번(한국 시각 새벽 3시 43분), 손으로 실행할 때, PR에 `full-test` 라벨을 붙일 때 | 화면 시험(`docs/*.e2e.*`) 전부. 시험 파일마다 따로 돈다 |

하루 한 번과 손으로 실행하기는 `full.yml`이 기본 브랜치(`main`)에 있어야 된다. 그 전에는 라벨을 쓴다. 다시 돌리려면 라벨을 뗐다 붙인다.
