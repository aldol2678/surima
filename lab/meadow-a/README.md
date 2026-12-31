# 해 지는 들녘의 픽셀 풍경

[같은 자리에서 전환](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/) · [최적화 전](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/?version=before) · [최적화 후](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/a.html?v=94aef7f) · [첫 A안](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/first.html) · [기존 원본](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/base.html)

여우 들녘에서 시작한다. ‘다음’을 누르면 개울가 나무, 솔숲 절벽, 여우 야영지, 노을 개울, 망루 길 순으로 돌아간다. 주소의 ?view=1~6으로도 각 장소를 열 수 있다. ‘기존’은 두 효과를 끄고 ‘첫 A안’은 수목과 절벽 변경만 끈다. ‘플레이’는 선택한 모습 그대로 시작한다. 비교 페이지에서는 맑은 날을 고정한다. 일반 날씨와 정상 시작 동선은 각 게임 파일에서 확인한다. 같은 프리뷰 호스트에서 저장 공간을 공유하며 운영 호스트와 분리된다.

## 적용 범위

- 발 위치 (6,106) 중심 반경 27m까지 강도 100%, 다음 13m에서 점차 줄어 40m부터 0%다. 첫 A안의 풀, 물, 지형색과 하늘을 유지한다.
- 처음 진입할 때 48×48 무늬 여덟 장을 한 장에 생성한다. 가지 위치와 줄기는 3D이고 작은 잎 묶음만 카메라를 바라본다. 나무는 기존 배치, 크기 배율과 판정을 공유한다. 금빛 큰나무는 원래 뿌리와 줄기를 그대로 그린다. 멀리 보이는 능선에 숲을 두 겹 겹친다.
- 외곽의 마른 비탈에 바위와 잔디 턱을 더한다. 높이 함수, 이동·시야 판정, 적, 저장과 전투 규칙은 변경하지 않는다. 절벽은 타거나 파는 물리 지형으로 쓸 수 없다.
- 경계에서는 절벽 높이를 낮추고 나무를 개체별로 교체한다. 빠르게 왕복하면 교체가 보일 수 있다. 추가 도형과 잎 투명도 처리 및 초기 생성 비용이 있다.

## 비교 재현

저장소 루트에서 Node와 Playwright, Chromium을 준비한다.

```sh
npm ci
npm run scripts
git show 0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad:index.html > /tmp/surima-base.html
git show fa66d8f75c72b0069b2ba5574d84318bfa09686c:index.html > /tmp/surima-first.html
node lab/meadow-a/check.cjs /tmp/surima-base.html /tmp/surima-first.html index.html /tmp/surima-compare
```

다른 Chromium 경로는 QA_CHROMIUM 환경 변수로 지정한다. PC 960×540 및 터치 390×844에서 난수와 가상 60Hz 시계를 고정한다. 각 환경에서 절벽·활엽수·소나무·역광, 마을, 야영지, 개울, 비, 경계 중간, 바깥, 복귀, 물 탄, 자동 연계 등 13장면을 비교한다. 화면은 HUD 전의 WebGL 색 버퍼다. 소프트웨어 렌더러의 단일 프레임 소요 시간으로 실기기 FPS를 추정하지 않는다.

## 모바일 최적화 전후 검수

모바일의 들녘에서만 절벽과 소품의 인덱스 범위를 추려서 그린다. 인스턴스 갱신은 그리는 프레임에 맞춘다. 표시할 물체를 고를 때 화면 밖에 있는 조각을 제외하고, 구역을 나갈 때 원래 목록을 복원한다. 화질 프리셋, 화면 배율, 마법과 물리 갱신 주기, 기본 프레임 상한은 유지한다.

아래 검사는 나무·절벽이 있는 두 빌드의 색 버퍼 SHA-256과 플레이 상태, 범위 밖의 그리기 호출과 삼각형 수를 대조한다. PC 높음, 터치 세로 낮음·보통, 터치 가로 보통에서 각 13장면을 실행한다. 위의 세 버전 검사와 달리 이 모드에서는 첫 번째 HTML 인자를 읽지 않는다.

```sh
git show a239429cc2841ac1cedd7233d3030cf5b043ec1d:index.html > /tmp/surima-before.html
MOBILE_COMPARE=1 node lab/meadow-a/check.cjs - /tmp/surima-before.html index.html /tmp/surima-mobile
```

[실기기 측정 페이지](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/fps)는 터치 기기에서 열면 자동으로 시작한다. 화면 방향을 유지하고 측정 중에는 조작하지 않는다. a는 최적화 전, b는 최적화 후다. 기본 순서는 abba이고 /fps?order=baab로 반대 순서도 측정한다. 같은 탭에서 네 차례 빌드를 바꿔 열고, 완료하면 표와 JSON을 보여 준다. 중간 수치는 같은 탭의 sessionStorage에만 임시 보관한다.

- 맑은 날, 보통 화질, 시드 11로 여우 들녘·개울가 나무·솔숲 절벽에서 좌우로 카메라를 돌린다. 매 차례 첫 준비 3.5초, 이후 구간마다 준비 1.2초를 제외하고 각 5초 이상 측정한다. 두 번째 측정 쌍에서는 60 상한을 먼저 시험한다.
- 게임의 실제 render 직후 호출되는 drawn에서 연속한 두 프레임의 시간차를 잰다. FPS는 간격 수의 합을 경과 초의 합으로 나눈 값이다. 브라우저가 패널에 표시한 횟수는 별도 계측하지 않는다.
- p95와 max는 각 시점의 간격(ms), over50은 50ms 초과 간격 수다. cpu는 그린 프레임의 갱신과 그리기 제출 시간으로 GPU 완료 시각은 포함하지 않는다. calls와 tris는 측정 구간 프레임당 평균이다.
- 화면이 가려지거나 해상도·플레이 상태가 달라지면 중단한다. 원격 기기에서의 짧은 구간이므로 장시간 발열, 실전 전투와 모든 기종의 성능을 보장하지 않는다.

## 배포 구조

나무·절벽을 더한 비교 기준은 a239429, 모바일 최적화 빌드는 94aef7f다. 프리뷰와 검증 파일은 본편에 들어가지 않는다. 독립 Worker는 네 HTML의 SHA-256을 검사하고 캐시한다. 루트에는 preview.js, 별도의 /fps에는 fps.js만 덧붙인다. 아래 명령은 이 문서가 있는 디렉터리에서 실행한다.

```sh
node --input-type=module -e 'import fs from "node:fs";const read=f=>fs.readFileSync(f,"utf8");process.stdout.write(read("worker.mjs").replace(/^import (preview|benchmark) .*$/gm,(_,name)=>"const "+name+"="+JSON.stringify(read(name==="preview"?"preview.js":"fps.js"))+";"))' > /tmp/meadow-preview.mjs
```

기존 music 디렉터리의 여섯 파일은 /music/ 정적 자산으로 연결한다. Worker의 주소와 버전 고정값은 이 비교용이다. 운영 경로나 다른 프리뷰를 덮어쓰지 않는다.
