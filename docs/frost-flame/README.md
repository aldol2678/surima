# 수리마 · 빙결술사와 화염술사 개발 패킷

[구현 지시서](START_HERE.md) · [본편과 전직](briefs/01-field.md) · [32종 명세](briefs/02-spells.md) · [전투와 연출](briefs/03-combat.md) · [검수와 프리뷰](briefs/04-release.md)

## GitHub에서 시작하기

이 Draft PR은 개발 인계용이다. 병합을 기다릴 필요가 없다. 아래 명령을 수리마 저장소에서 실행하면 패킷만 임시 폴더로 꺼낼 수 있다. ZIP을 따로 첨부할 필요가 없다. PROMPT.txt의 압축 해제 문구는 ZIP으로 전달받았을 때만 적용한다.

```bash
set -eu
git fetch --no-tags origin refs/heads/docs/surima-frost-flame-codex-1231
HANDOFF=$(git rev-parse FETCH_HEAD)
export PKT=$(mktemp -d)
git archive "$HANDOFF:docs/frost-flame" | tar -xf - -C "$PKT"
(cd "$PKT" && sha256sum -c SHA256SUMS)
printf '%s\n' "$PKT/START_HERE.md"
```

원본 패킷 21개 파일을 그대로 풀어 두고 이 안내를 추가했다. SHA256SUMS는 원본 목록 자체와 이 안내를 제외한 20개 파일을 검사한다. 구현 브랜치는 [필드 본편](https://github.com/aldol2678/surima/tree/ark/title-save-preview-1226)의 최신 호환 커밋에서 별도로 시작한다. 인계 문서나 검증 산출물을 게임 변경에 섞지 않는다.

## 인수 기준

| 대상 | 구현할 내용 |
|---|---|
| 성장 | 빙결술사·화염술사 2직업, 4갈래, 수업 공간 2개, 전직 시험 6개, 기존 마법책 4칸 |
| 빙결술사 | 16종 전부. [#89](https://github.com/aldol2678/surima/pull/89)의 블리자드 소용돌이(5서클), 빙옥 · 봉인 사슬(6서클 스승 전수), 절대영도 · 빙결 균열(빙하술사 7서클)은 원본 VFX와 조준·판정을 연결한다. |
| 화염술사 | 공통 6종, 들불술사 5종, 폭렬술사 5종. 16종 각각의 효과와 구별되는 연출, 불씨와 심지의 소비·소멸·전파를 검증한다. |
| 전달 | 정상 승급과 실제 전투 검수 → 별도의 구현 Draft PR 개설 및 재조회 → 동일 HEAD의 격리 프리뷰 배포 → 원격 플레이 확인 → 구현 PR 본문에 URL과 결과 기록 |

수치는 전투 검사용 초깃값이다. [사전 검사](checks/README.md)는 성장 규칙과 원본 조준 범위의 독립 확인 결과다. 실제 통합 전투·성능은 새 구현 빌드에서 검증한다. [#85](https://github.com/aldol2678/surima/pull/85)의 황금 집중 포격은 제외한다. 기존 PR 변경, 병합, 운영 배포, 운영 저장 쓰기 또는 유료 실기기 세션은 진행하지 않는다.
