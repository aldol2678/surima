# 01 · 정확한 본편에서 시작하기

## 읽기 기준

| 대상 | 확인한 스냅샷 | 처리 |
|---|---|---|
| [필드 #51](https://github.com/aldol2678/surima/pull/51) · [#81](https://github.com/aldol2678/surima/pull/81) | [ark/title-save-preview-1226 · 0cb353a](https://github.com/aldol2678/surima/tree/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad) | 새 PR의 base 후보. main을 자동 선택하지 않는다. |
| [#89](https://github.com/aldol2678/surima/pull/89) | [claude/ice-spells · c521704](https://github.com/aldol2678/surima/tree/c521704264b9a8a3bc9948eb1ca463959e9b8fc2) | 조준, 판정, 연출 및 필요한 의존 파일만 이식한다. |
| [#85](https://github.com/aldol2678/surima/pull/85) | [bc3f357](https://github.com/aldol2678/surima/tree/bc3f357b0ebfb14c6969ab8ef34f6add72c2ee22) | #89의 선행 기반이다. 공유 모듈은 필요하다. 황금 마법과 시험장은 제외한다. |

실행할 때 원격·PR 상태를 다시 읽는다. 저장소가 aldol2678/surima인지, 최신 플레이 가능 필드에 src/growth.json, src/growth-magic.ts, src/mage-tower-rules.ts, rust-core/scripts.mts와 필드 진입점이 있는지 확인한다. 필드가 승계됐다는 근거가 있으면 실제 승계 브랜치를 사용하고 근거를 적는다. 동일 브랜치가 전진했으면 최신 호환 HEAD를 쓴다. 작업 끝에 base가 전진했으면 충돌과 변경된 전제부터 재검토한다. #89가 전진한 경우 고정판과 차이를 확인하고 검수된 수정만 수용한다. 새 체크섬을 무조건 신뢰하지 않는다. 이미 들어온 구현은 중복 이식하지 않는다. 이전 Draft나 타인의 브랜치를 덮어쓰지 않는다.

### 준비 예시

Node 22.18 이상, Python 3.10 이상. 패킷 루트 절대 경로를 PKT로 설정한다. 아래는 일반적인 새 작업의 예시다. 기존 동명 브랜치·PR이 있으면 소유자와 범위를 먼저 확인하고 별도 이름을 쓴다. 실패한 줄을 건너뛰어 엉뚱한 HEAD에서 진행하지 않는다.

```bash
set -eu
REPO=$(git rev-parse --show-toplevel)
git remote get-url origin
git status --short
gh pr view 51 -R aldol2678/surima --json state,headRefName,headRefOid,baseRefName
gh pr view 89 -R aldol2678/surima --json state,isDraft,headRefName,headRefOid,baseRefName
BASE=ark/title-save-preview-1226
BR=codex/surima-frost-flame
TMP=$(mktemp -d)
git fetch --no-tags origin "refs/heads/$BASE"
B=$(git rev-parse FETCH_HEAD)
git fetch --no-tags origin refs/pull/89/head
ICE=$(git rev-parse FETCH_HEAD)
printf '%s\n' "$B" "$ICE"
git worktree add --detach "$TMP/base" "$B"
git worktree add -b "$BR" "$TMP/field" "$B"
node "$PKT/tools/growth.mjs" "$TMP/base" > "$TMP/before.json"
node "$PKT/tools/ice.mjs" git "$REPO" "$TMP/ice"
node "$PKT/tools/ice-rules.mjs" "$TMP/ice"
python3 "$PKT/tools/prepare-growth.py" "$TMP/base" > "$TMP/growth.json"
cd "$TMP/field"
```

ice.mjs의 git 모드는 고정 SHA의 blob을 읽는다. 얕은 복제에서 해당 객체가 없으면 권한 내에서 #89 이력 또는 해당 SHA를 추가로 fetch한다. 불일치가 있으면 누락과 변경을 구분한다. 고정판 압축을 검증할 때는 dir 모드를 쓴다. tools는 새 작업 트리에 자동으로 복사하지 않는다. 원본과 대비해 필요한 변경만 반영한다.

## 성장과 UI

- data/expansion.json의 classes, branches, spells, trials만 src/growth.json 동명 배열 끝에 추가한다. tools/prepare-growth.py는 위 방식으로 기존 파일의 공백과 순서를 유지하는 후보를 만든다. 검토 후 반영한다. ref, rooms, 동작표는 성장표 최상단에 쓰지 않는다. 기준판에서 공개 직업 5→7, 숨은 origin 1 유지, 갈래 10→14, 주문 164→196, 시험 16→22다. 기존 ID·번역·배열 순서, s001~s164를 유지한다. 새 ID 충돌 시 기존 항목 덮어쓰기 금지. 비어 있는 새 연속 ID로 데이터·동작·대여·테스트를 함께 재매핑하고 대조표를 남긴다.
- 서클 3/4/5/6/7/8/9의 최소 레벨은 10/15/20/25/30/35/40이다. 직업은 3서클, 전문화는 6서클, 스승 전수는 6서클 이상 양쪽 공통이다. 갈래별 9서클은 그 갈래 대가 자격이 필요하다. 각 직업은 공통 3+1+1종에 직접 전수 1종, 갈래별 2+1+1+1종이다. 1개 경로 최대 11종이며 기존 4칸만 사용한다.
- src/growth-rules.ts의 promote, job, learn, master, available, refresh, training, clean과 src/growth-trials.ts의 실제 시험 완료 경계를 유지한다. 직업을 배운 것만으로 숨은 길을 닫지 않는다. 6서클 전 첫 전용 실전 시전은 기존 5초 확인을 거쳐 성공한 경우에만 castClass를 기록한다. 대여·취소·오입력·연습은 영구 기록하지 않는다. 갈래 교체 시 잠긴 주문을 치우고 복귀 시 빈칸만 복원한다. 스승 주문은 다른 직업에서 잠긴다.
- src/mage-tower-rules.ts의 방과 forks(theme,level)의 3~7 고정 처리를 갈래를 가진 직업 기준으로 바꾼다. rooms의 빙결술사 서리의 온실·설하(11, bay −3), 화염술사 불씨의 화로·단휘(12, bay +5)를 시작점으로 3~9층 동선을 확인한다. 6층부터 양 제단과 전수를 연다. 기존 1~10번 테마 및 10번 수업실 보존. 실제 입구·외벽·카메라·상호작용 반경이 겹치면 bay와 방 경계를 조정한다. 방 렌더, 스승 외형·대사·이름판·마법책·전직 UI·아이콘·잠금 사유·MP 미리보기까지 연결한다. 7개 직업이 세로 화면에서도 모두 선택돼야 한다.

## 전직 시험 6개

trials.loan을 임시로 주고 실전과 같은 판정 함수를 호출한다. 성공은 상태와 위치로 판정한다. 버튼 순서만 맞춰서는 통과하지 않는다. 실패·나가기·재시작에서 타이머·불씨·표적을 초기화하고 원래 마법책과 자원을 복구한다. 정상 완료 때만 기존 승급·전직 처리를 한 번 실행한다.

| 시험 | 대여 | 성공 및 실패 조건 |
|---|---|---|
| 빙결술사 | 165, 166 | 마른 돌진 표적에 바늘을 맞히고 냉기가 0.5초를 넘어선 뒤 매듭으로 얼린다. 너무 이른 적중은 갱신만 한다. |
| 화염술사 | 181, 182 | 마른 적에게 불씨를 붙이고 표시된 원 안에서 폭발시킨다. 원 밖 기폭은 실패한다. |
| 빙하술사 | 172, 171 | 눈더미 중심을 전진 빙벽이 지나고 표적이 원 안으로 밀려 들어가야 한다. |
| 봉인술사 | 176, 177 | 낙인 대상이 실제 준비 중일 때 중단 이벤트를 확인한다. |
| 들불술사 | 188, 187 | 훈련용 불씨 하나를 미리 준다. 가까운 후보를 방화선으로 차단하고 같은 쪽 두 번째 적에게 옮긴다. |
| 폭렬술사 | 192, 193 | 훈련용 불씨가 있는 표적을 심지로 전환하고 밀어 원 안에서 만료시킨다. 제한 시간은 6초보다 넉넉하게 둔다. |

## 저장과 반복 진입

구판 clean은 새 ID가 포함된 성장을 거절한다. 기존 v4·WS1 원본이 있는 키를 새 빌드로 덮지 않는다. 격리 프리뷰는 별도 origin과 저장 공간에서 일반 플레이의 저장·불러오기를 검증한다. 기존 기록은 합성 복사본으로만 이관 시험한다. 잘못된 가져오기는 현재 기록 교체 전에 취소하고 안내한다. 임시 시험과 빠른 진입은 성장 외에도 탐험·업적·장비·자동 저장·클라우드 동기화 등 쓰기를 막고 세션 종료 시 폐기한다. 직업 전환·지역 이동·사망·불러오기 때 휘발성 전투 상태는 복원하지 않는다. 쿨다운 초기화 악용도 확인한다. 운영 저장 전환 계획은 별도다.
