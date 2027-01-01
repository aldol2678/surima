# 사전 검사와 도구 사용법

패킷을 만든 시점의 검사다. Node 24.24.0을 사용했다. 도구는 저장소 밖에서 실행한다. 재현 후 새 결과는 다른 경로에 보관한다.

| 파일 | 확인한 것 | 확인하지 않은 것 |
|---|---|---|
| [growth.json](growth.json) | [필드 기준판](https://github.com/aldol2678/surima/tree/0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad)의 성장·장비 규칙에 후보 행을 메모리로 추가했다. 계수기에 포함한 단언 455개와 4갈래 × 7서클의 28개 목록이 통과했다. 전문화 전에는 같은 직업 두 갈래의 목록이 같다. | 마탑·필드 진입, 실제 전직 시험, 학습 UI, WS1 저장 전체와 전투 |
| [ice-files.json](ice-files.json) | [#89 원본](https://github.com/aldol2678/surima/tree/c521704264b9a8a3bc9948eb1ca463959e9b8fc2)의 TS 22개와 GLSL 20개로 SHA-256 목록을 만들고 임시 디렉터리 추출본과 대조했다. | 필드 번들 컴파일과 셰이더 렌더링 |
| [ice-rules.json](ice-rules.json) | 원본 순수 규칙에 시드 123456, 평면, yaw 0, 세 품질을 적용했다. 각 품질 81×101점에서 원 2종과 눈길 시각 3개를 대조해 122,715건이 일치했다. 143·205틱과 빙옥 폐쇄·파쇄 시각도 확인했다. | 실전 피해, 보스, 장애물, 성능과 단말 호환성 |

## 동봉 도구

- tools/growth.mjs BASE [CANDIDATE]는 기준판과 후보의 성장 규칙을 읽는다. 후보 생략 시 메모리에서만 행을 추가한다. 기존 배열 앞부분 보존과 ID 충돌, 신규 주문 수치 누락과 전직·전수·장착 조건을 검사한다. 기준판이 달라졌다면 경고에 나온 파일을 재검토한다.
- tools/prepare-growth.py BASE는 새 성장표 후보를 표준 출력으로만 보낸다. 원본 경로로 리다이렉트하지 않는다. 임시 복사본의 후보 검사와 중복 입력 거절을 시험했다.
- tools/ice.mjs git REPO [NEW_DIR]는 이미 로컬에 있는 고정 Git 객체를 읽는다. dir REFERENCE [NEW_DIR]는 원본 파일을 직접 읽는다. 새 출력 폴더를 지정하면 42개가 전부 일치할 때만 쓴다. 이 패킷은 원본 게임 코드·에셋을 포함하지 않는다. 사전 검사는 dir 경로로 수행했다. 원격 Git fetch와 직접 git 모드는 실행 환경에서 다시 확인한다.
- tools/ice-rules.mjs TREE는 원본과 이식 후 각각 실행해 비교한다. 저장소 내부 src/arc-*-rules.ts에서 default 모듈을 읽는다.
- tools/preview.mjs info FIELD SHA는 현재 HEAD와 추적 파일 상태를 확인하고 빌드 정보를 출력한다. verify FIELD SHA URL은 대상 URL에서 두 번 GET으로 실제 HTML 바이트와 메타데이터를 대조한다. 로컬 임시 HTML을 사용해 일치·다른 HTML·다른 SHA를 구분했다. 실제 Cloudflare 배포나 PR 상태를 검사한 결과가 아니다.
- 명령 예시는 [01](../briefs/01-field.md)과 [04](../briefs/04-release.md)에 있다. 이 검사에 성공해도 구현된 게임에서 별도의 조작 검수와 회귀 검사가 필요하다.
