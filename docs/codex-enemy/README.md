# 수리마 C · 몬스터 5종 행동 AI와 독립 전투 시험장

감지와 공격 예고를 지키면서 적이 지형과 동료를 활용하도록 하고, 같은 전투를 기존 행동과 새 행동으로 비교한다.

**기획·개발 인계용 Draft** · 2026-12-31 · [실행 지시서](CODEX.md) · [구현 순서와 인수 기준](PLAN.md) · [검사 목록](acceptance.json)

| 구분 | 지정값 |
|---|---|
| 저장소 | [aldol2678/surima](https://github.com/aldol2678/surima) · PC/모바일 웹 필드 RPG |
| 문서 브랜치 | `docs/surima-abc-c-enemy` · 문서 PR은 필드 브랜치 기준 |
| 구현 기준 | [ark/title-save-preview-1226 @ 0cb353a8](https://github.com/aldol2678/surima/tree/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad) |
| 새 구현 브랜치 제안 | `lab/surima-enemy-tactics` |
| 작업 경계 | lab/enemy-tactics/와 전용 검사·근거만 추가한다. 본편 코드, 공개 도감, 드롭과 저장, W3 지형은 변경하지 않는다. |

[본편 필드](https://github.com/aldol2678/surima/tree/ark/title-save-preview-1226)에서 독립적으로 시작할 수 있다. [#83](https://github.com/aldol2678/surima/pull/83) 진행과 [#82](https://github.com/aldol2678/surima/pull/82) W2·W3의 검증 순서를 바꾸지 않는다.

## 패킷 실행

저장소 루트에서 아래 명령으로 문서만 임시 경로에 꺼낸다. PR 본문에 고정된 커밋과 가져온 커밋이 다르면 수정 내역부터 확인한다. 소스 대조는 깨끗한 별도 디렉터리에서 수행한다.

```sh
set -eu
ROOT="$(mktemp -d)"
git fetch origin refs/heads/docs/surima-abc-c-enemy
DOC="$(git rev-parse FETCH_HEAD)"
git archive "$DOC" docs/codex-enemy | tar -x -C "$ROOT"
PACKET="$ROOT/docs/codex-enemy"
git fetch origin refs/heads/ark/title-save-preview-1226
git worktree add --detach "$ROOT/baseline" 0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad
(cd "$ROOT/baseline" && node "$PACKET/probe.mjs") > "$ROOT/observed.json"
diff -u "$PACKET/reference.json" "$ROOT/observed.json"
node "$PACKET/check.mjs" > "$ROOT/result.json"
```

Node 24.24.0에서 [기준 출력](reference.json)을 생성했다. 검사는 [probe.mjs](probe.mjs)를 실행한 현재 디렉터리의 소스를 읽는다. Node 연습 모드에서 5종의 데이터와 감지·지형 모듈 진입점을 확인한다. 버전이 달라진 경우 원인과 변경 전후 대조를 남긴다. 이 단계는 개발 대상의 시험 통과를 뜻하지 않는다.

## 결과를 검토하는 법

[검사 목록](acceptance.json)의 16개 ID에 맞춰 생성한 result.json에 상태·근거 경로·설명을 작성한다. PASS와 FAIL에는 실제 근거를 연결한다. 실패, 선행 장애(BLOCKED), 미실행(NOT_RUN)은 원인을 남긴다. `node "$PACKET/check.mjs" "$ROOT/result.json"`으로 확인한다. 종료 코드 0은 전 행 PASS 표기, 2는 미통과 항목 존재, 1은 형식 오류다. 검사기는 근거 내용의 진위까지 판단하지 않는다.

최종 검토 자료는 직접 조작 가능한 시험장, 동일 입력 재생, 5종별 대조표, 실패 시드와 전투 영상 또는 연속 화면이다. 표본 수와 변경 전후 버전을 적고 불리한 결과도 포함한다.
