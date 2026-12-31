# 수리마 B · 마법 196종 전투 시뮬레이터와 밸런스 대시보드

실제 장착 가능한 마법을 같은 전투 조건에서 비교하고, 과도한 조합과 쓰임이 약한 주문을 재현 가능한 사례로 찾는다.

**기획·개발 인계용 Draft** · 2026-12-31 · [실행 지시서](CODEX.md) · [구현 순서와 인수 기준](PLAN.md) · [검사 목록](acceptance.json)

| 구분 | 지정값 |
|---|---|
| 저장소 | [aldol2678/surima](https://github.com/aldol2678/surima) · PC/모바일 웹 필드 RPG |
| 문서 브랜치 | `docs/surima-abc-b-balance` · 문서 PR은 필드 브랜치 기준 |
| 구현 기준 | [codex/surima-frost-flame @ 6103b42c](https://github.com/aldol2678/surima/tree/6103b42c8b01e493126ac54508c940aa525b1f80) |
| 새 구현 브랜치 제안 | `lab/surima-spell-balance` |
| 작업 경계 | lab/spell-balance/와 전용 검사·근거만 추가한다. 게임 소스·빌드·수치·저장·전직 규칙을 편집하지 않는다. |

**브랜치 주의** · 이 문서의 부모에는 신규 32종이 없다. 구현은 [#92](https://github.com/aldol2678/surima/pull/92)의 검증한 코드에서 분기한다. #92가 필드에 병합됐다면 196종과 규칙이 포함된 최신 필드를 사용한다.

## 패킷 실행

저장소 루트에서 아래 명령으로 문서만 임시 경로에 꺼낸다. PR 본문에 고정된 커밋과 가져온 커밋이 다르면 수정 내역부터 확인한다. 소스 대조는 깨끗한 별도 디렉터리에서 수행한다.

```sh
set -eu
ROOT="$(mktemp -d)"
git fetch origin refs/heads/docs/surima-abc-b-balance
DOC="$(git rev-parse FETCH_HEAD)"
git archive "$DOC" docs/codex-balance | tar -x -C "$ROOT"
PACKET="$ROOT/docs/codex-balance"
git fetch origin refs/heads/codex/surima-frost-flame
git worktree add --detach "$ROOT/baseline" 6103b42c8b01e493126ac54508c940aa525b1f80
(cd "$ROOT/baseline" && node "$PACKET/probe.mjs") > "$ROOT/observed.json"
diff -u "$PACKET/reference.json" "$ROOT/observed.json"
(cd "$ROOT/baseline" && node "$PACKET/probe.mjs" --csv) > "$ROOT/spells.csv"
diff -u "$PACKET/spells.csv" "$ROOT/spells.csv"
node "$PACKET/check.mjs" > "$ROOT/result.json"
```

Node 24.24.0에서 [기준 출력](reference.json)을 생성했다. 검사는 [probe.mjs](probe.mjs)를 실행한 현재 디렉터리의 소스를 읽는다. [196종 표](spells.csv)는 성장 데이터 추출값이며 실측 결과는 구현 때 작성한다. 버전이 달라진 경우 원인과 변경 전후 대조를 남긴다. 이 단계는 개발 대상의 시험 통과를 뜻하지 않는다.

## 결과를 검토하는 법

[검사 목록](acceptance.json)의 16개 ID에 맞춰 생성한 result.json에 상태·근거 경로·설명을 작성한다. PASS와 FAIL에는 실제 근거를 연결한다. 실패, 선행 장애(BLOCKED), 미실행(NOT_RUN)은 원인을 남긴다. `node "$PACKET/check.mjs" "$ROOT/result.json"`으로 확인한다. 종료 코드 0은 전 행 PASS 표기, 2는 미통과 항목 존재, 1은 형식 오류다. 검사기는 근거 내용의 진위까지 판단하지 않는다.

최종 검토 자료는 196행 이상 적용 범위표, 재현 가능한 전투 기록과 통계, 오프라인 한국어 대시보드, 조정 후보와 반례이다. 표본 수와 변경 전후 버전을 적고 불리한 결과도 포함한다.
