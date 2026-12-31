# 해 지는 들녘의 픽셀 풍경

[같은 자리에서 전환](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/) · [개선판](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/a.html?v=a239429) · [첫 A안](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/first.html) · [기존 원본](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/base.html)

여우 들녘에서 시작한다. ‘다음’을 누르면 개울가 나무, 솔숲 절벽, 여우 야영지, 노을 개울, 망루 길 순으로 돌아간다. 주소의 ?view=1~6으로도 각 장소를 열 수 있다. ‘기존’은 두 효과를 끄고 ‘첫 A안’은 수목과 절벽 변경만 끈다. ‘플레이’는 선택한 모습 그대로 시작한다. 비교 페이지에서는 맑은 날을 고정한다. 일반 날씨와 정상 시작 동선은 위 세 게임 파일에서 확인한다. 같은 프리뷰 호스트에서 저장 공간을 공유하며 운영 호스트와 분리된다.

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

## 배포 구조

개선판 빌드 커밋은 a239429다. 프리뷰와 검증 파일은 본편에 들어가지 않는다. 독립 Worker는 세 HTML의 SHA-256을 검사하고 캐시한다. 루트에만 preview.js를 덧붙인다. 아래 명령은 이 문서가 있는 디렉터리에서 실행한다.

```sh
node --input-type=module -e 'import fs from "node:fs";const read=f=>fs.readFileSync(f,"utf8");process.stdout.write(read("worker.mjs").replace(/^import preview .*$/m,()=>"const preview="+JSON.stringify(read("preview.js"))+";"))' > /tmp/meadow-preview.mjs
```

기존 music 디렉터리의 여섯 파일은 /music/ 정적 자산으로 연결한다. Worker의 주소와 버전 고정값은 이 비교용이다. 운영 경로나 다른 프리뷰를 덮어쓰지 않는다.
