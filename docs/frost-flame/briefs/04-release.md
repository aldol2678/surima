# 04 · 구현 검수, Draft PR, 격리 웹 프리뷰

## 본편에서 재현하는 진입점

일반 주소 / 는 정상 타이틀부터 시작한다. 정상 경로로 두 직업의 승급, 6개 시험, 수업, 전수, 장착, 교전, 저장 후 재진입을 증명한다. 추가로 아래 빠른 진입을 격리 프리뷰·로컬 전용으로 둔다. 현재 Growth.sandbox와 preview의 특정 직업 고정 경로를 확인한다. 테스트 모드도 기존 승급·전직·전수·대가 규칙을 통해 자격을 만들고, 실제 필드에서 플레이어 입력을 받아야 한다. 일반 도메인에서는 URL만으로 켜지지 않도록 호스트와 허용된 모드 조합으로 제한한다. 쓰기 차단과 테스트 배너·나가기 제공이 필수다. 기존 빌드가 제공하는 안전한 테스트 진입점이 있으면 같은 기능으로 대체하고 실제 주소를 PR에 적는다.

| 제안하는 쿼리 | 4칸 프리셋 | 직접 확인할 것 |
|---|---|---|
| ?ff=glacier | 165,169,170,173 | 눈길과 빙옥, 원형 균열의 실제 적중. 큰 연출이 끝난 뒤 다음 주문 |
| ?ff=seal | 176,177,178,165 | 돌진 예고 중단, 냉기 전달 1회와 보스 면역 |
| ?ff=wildfire | 181,188,187,189 | 원거리 적 3~5마리, 물길·벽·선 차단과 전파 순서 |
| ?ff=detonation | 185,192,194,196 | 마른 적 둘 이상에게 쇄도 → 각각 심지 부착 → 쌍화 기폭. 별도 초기화 후 심장 조기/자동 기폭 |
| ?ff=ember | 181,182,184,186 | 불씨의 저장·건조·재부착·연소·수동 기폭 |

목록은 진입 편의용이다. 전용 주문 32개 모두 정상 마법책에서 교체 가능해야 한다. 적 배치는 사라지지 않는 표적, 움직이는 적, 실제 공격하는 적을 구분한다. 준비 시간을 벌어 주되 정식 캐릭터의 마나·대기시간·무적을 바꾸지 않는다. 일반 경로에서 테스트 기능과 프리셋이 새지 않는지 별도 세션에서 확인한다.

## 자동 검사

필드 기준판의 docs/BUILD.md와 package.json을 먼저 읽는다. Node 22.18 이상에서 npm ci 후 아래 검사들을 실행한다. Rust 변경이 없으면 npm run scripts, 변경했으면 고정 Rust 도구판으로 npm run build를 사용한다. 이 기준판에 다른 브랜치의 build:web을 전제하지 않는다. Playwright와 Chromium은 프로젝트에서 쓰는 방법으로 준비한다.

```bash
set -eu
npm ci
npm run check
npm run scripts
node rust-core/build.mts --check
node "$PKT/tools/growth.mjs" "$TMP/base" "$PWD" > "$TMP/after.json"
node "$PKT/tools/ice-rules.mjs" "$PWD"
for t in growth growth-defense equipment mage-tower frost-flame; do
  node "docs/$t.test.mts"
done
for t in growth growth-gates equipment equipment-magic; do
  node "docs/$t.e2e.js"
done
node docs/mage-tower.e2e.mts
node docs/title-field.js
node docs/frost-flame.e2e.mts
git diff --check
```

새 docs/frost-flame.test.mts와 docs/frost-flame.e2e.mts를 직접 작성하고 지속적으로 실행 가능하게 남긴다. #89의 docs/ice-spells.test.mts는 실험 코드가 본편에 없는지도 검사하므로 원본 분리 작업 공간에서만 그대로 돌린다. 유효한 순수 규칙·시각 계약 검사를 새 본편 테스트에 옮긴다. 예전 개수 기대값이 실패하면 기존 항목 보존과 새 개수를 각각 단언한다. 테스트 삭제·건너뛰기로 통과시키지 않는다. unsupported.e2e.js를 수행하면 다른 E2E와 분리한다. 변경된 실제 파일명·환경 제약과 기준판부터 재현되는 실패는 따로 적는다.

| 검수 단위 | 완료 기준 |
|---|---|
| 성장·시험 | 4갈래 × 3~9서클 28경로, 6개 시험 각각 성공·실패·재시작, 전수 전후와 대가 교체, 4칸 복귀, 첫 전용 주문 확인·취소, origin 양쪽 결과 |
| 32종 | 각 ID당 실제 입력으로 성공 1건과 02의 경계 사례 1건 이상. 시전 전후 MP·CD, 대상 ID·틱·피해·상태·위치, 표시된 연출, 예상과 관찰을 로그로 남긴다. 0 피해도 실제 변화 단언. 중복 탄과 불필요한 룬·지형 기록 0건 |
| 빙결 | 냉기 0.49/0.50/0.51초와 젖음·재빙결 면역·보스. 원과 길 안쪽/경계/바깥쪽·후방·이탈·재진입·벽. 30/60Hz·지연 프레임·정지에서 동일 타격 수. 큰 연출 도중 중복 입력 거절과 이탈 정리 |
| 화염 | s185로 둘 이상 부착 후 s192 두 번과 s194를 실제 MP·CD로 연속 사용. 한 개뿐인 경우, 동시 만료·수동, 순환 배치·방화선·물 노출, s196 연타 및 취소, 구역 이동 후 유령 폭발 0건. s190 두 기점 충돌과 차단 양쪽 |
| 회귀 | 구판 합성 저장 1~9서클, 새 저장 왕복·손상 가져오기 거부, 전직·재접속, 기존 M4/M5·마법책·장비 절약·기존 얼음 주문·마탑 동선. 시험 세션 전후 저장값 동일 |
| 화면 | 브라우저 360×800, 390×844, 1280×720 등에서 터치·키보드, 7개 직업 접근, 조준과 취소, 슬롯, 텍스트 잘림·예고 가림·콘솔과 WebGL 오류 확인. 대표 장면은 #89 3개 및 s185·189·196, 두 전직 화면을 남긴다. |
| 성능 | 같은 시드·카메라·적 수·품질·기기에서 기준판/새 빌드 일반 전투, 새 빌드 연출 첫 사용과 반복 사용을 구분한다. 시작/끝 로딩, index 크기, 프레임시간 중앙값·p95, 큰 끊김, 10회 반복과 장면 재진입 뒤 자원 잔류를 기록한다. 동일 조건이 없으면 비교 미확인이다. |

#89의 과거 실기기 기록은 Galaxy M32·S24·iPhone 15에서 중간 품질 단일 빙결 연출 3종을 본 9개 조합이다. S24의 30Hz 제한 환경으로 60 FPS를 보증할 수 없다. 신직업 본편 통합, 화염 16종, 실제 교전·중첩, 장시간 발열, Galaxy A 시리즈는 이 기록으로 검증되지 않는다. 이 작업의 필수 검수는 실제 격리 주소에서의 브라우저 플레이까지다. 추가 실기기 세션은 이 패킷으로 시작하지 않는다. 별도 승인 후 웹 프리뷰 Device Control에서 Galaxy S24·Galaxy A 1종·iPhone 1종을 검토한다. 에뮬레이션을 실기기로 기재하지 않는다.

## 새 Draft PR을 먼저 만들기

1. 로컬 검수 후 diff와 산출물 동기화를 확인한다. 실제 변경 파일만 명시해 커밋하고 새 브랜치만 push한다. 기존 #51·#85·#89에 커밋하거나 PR 상태를 변경하지 않는다. 공개할 수 있는 근거만 사용한다. 기존 workflow의 자동 검사를 중복 실행하거나 full-test 라벨을 붙이지 않는다.
2. 아래와 같이 PR.md를 채워 새 Draft를 만든다. 프리뷰는 최초에 대기 상태로 표시한다. 생성 응답이 불명확하면 같은 head와 base로 먼저 조회한다. 중복 생성하지 않는다.

```bash
git push -u origin "$BR"
gh pr create -R aldol2678/surima --draft --base "$BASE" --head "$BR" \
  --title '빙결술사·화염술사 본편 전직과 전용 주문 32종 연동' --body-file "$TMP/pr-body.md"
gh pr view "$BR" -R aldol2678/surima --json number,url,state,isDraft,baseRefName,headRefName,headRefOid
```

3. OPEN, isDraft=true, base, head, headRefOid와 로컬 git rev-parse HEAD 일치를 확인한다. 링크와 전체 SHA를 기록한다. PR 생성이 막히면 검증된 로컬 커밋과 본문·오류를 남기고 원격 상태를 추측하지 않는다. Draft 확인 전 배포는 진행하지 않는다.

## 같은 커밋의 격리 프리뷰 배포

- 기존 수리마 프리뷰 방식을 먼저 확인한다. 승인된 Cloudflare 계정에서 새 전용 workers.dev 이름(예시 surima-frost-flame-<sha8>-preview)을 쓰고 기존 Worker·도메인·경로를 덮지 않는다. 운영 라우트·별칭·시크릿·DB·KV·분석 수집·실제 저장 API 연결을 제외한다. 기존 프리뷰를 건드리지 않는다. 계정과 대상이 불분명하거나 결제·추가 권한이 필요하면 배포를 보류하고 구체적 사유를 남긴다.
- 별도 임시 디렉터리의 공개 허용 목록만 배포한다. 기준판은 index.html에 본체가 들어간다. 꼭 필요한 정적 자산이 있는지 네트워크 기록으로 확인한다. 작업 트리 전체, .git, 환경 파일, 원본 데이터, 검수 로그, 패킷은 업로드하지 않는다. 스크립트나 원격 CI의 운영 배포 단계는 호출하지 않는다.
- 아래 예시는 승인된 환경에 Wrangler가 준비된 경우에만 쓴다. CLI 설치·자격 요청이나 배포 권한 우회를 뜻하지 않는다. 같은 이름이 비어 있는지 먼저 조회하고 배포 인증정보는 출력하지 않는다. 기존 빌드가 정적 호스팅 밖의 API에 기대면 동작을 확인하고 안전한 독립 설정으로 해결한다.

```bash
# SHA는 PR 조회 결과의 전체 headRefOid로 지정한다.
WEB="$TMP/preview"
mkdir -p "$WEB/public"
cp index.html "$WEB/public/"
node "$PKT/tools/preview.mjs" info "$PWD" "$SHA" > "$WEB/public/build-info.json"
NAME="surima-frost-flame-$(printf '%s' "$SHA" | cut -c1-8)-preview"
cat > "$WEB/wrangler.toml" <<END
name = "$NAME"
compatibility_date = "2025-09-01"
workers_dev = true
[assets]
directory = "./public"
END
(cd "$WEB" && wrangler deploy --config ./wrangler.toml --dry-run)
# 예상 Worker 이름, 계정, 자산 목록, 바인딩 없음 확인 후 실행
(cd "$WEB" && wrangler deploy --config ./wrangler.toml)
# URL은 실제 배포 응답의 https://...workers.dev/ 주소다.
node "$PKT/tools/preview.mjs" verify "$PWD" "$SHA" "$URL"
```

배포 응답의 Worker와 버전 ID, 활성 버전·트래픽, GET /와 /build-info.json, SHA-256을 확인한다. 서버에서 HTML을 변형해 해시가 다르면 일치로 간주하지 않는다. 실제 URL을 새 브라우저 프로필에서 열어 타이틀→필드, 정상 성장 및 5개 빠른 진입과 두 직업의 전투를 재검수한다. 접근 제한·잘못된 버전·화이트스크린·원격 저장 요청을 확인한다. 코드가 바뀌면 같은 새 Draft 브랜치에 정상 push 후 다시 HEAD를 조회하고 새 빌드로 재검수한다. 문제 있는 프리뷰는 해당 작업 전용 대상에 한해 접근을 차단하거나 검증된 동일 전용 버전으로 되돌릴 수 있을 때만 조치한다. 다른 배포는 그대로 둔다.

마지막으로 생성한 PR의 본문에 실제 URL·조작법·검수 결과와 한계를 추가하고 PR 상태와 본문을 재조회한다. 별도 댓글·메시지·리뷰어 호출·Ready 전환·병합·운영 반영은 하지 않는다. 최종 답변은 구현, Draft, 프리뷰, 원격 플레이, 실기기를 구분한다. 성공 응답만 있으면 검증 미완료, 명시적 오류는 실패, 실행 근거가 없으면 미확인으로 남긴다.
