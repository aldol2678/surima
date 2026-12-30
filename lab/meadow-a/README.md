# 해 지는 들녘의 픽셀 풍경

[같은 자리에서 전환](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/) · [게임 전체 A안](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/a.html) · [기존 원본](https://surima-meadow-a-1231-preview.aldol-lab.workers.dev/base.html)

비교 페이지에서 노을 개울, 여우 야영지, 망루 길을 순서대로 볼 수 있다. ‘기존’은 같은 프레임 구성에서 실험 재질 강도를 0으로 내린다. ‘여기서 플레이’는 선택한 스타일로 시작한다. 빠른 비교에서는 맑은 날을 고정한다. 날씨 변화와 정상 시작 동선은 게임 전체 링크를 이용한다. 모두 별도 프리뷰 호스트에서 실행하므로 운영 저장과 분리된다.

## 적용 범위

- 발 위치 (6,106) 중심. 반경 27m까지 100%, 그 뒤 13m는 점차 줄고 40m부터 0%다. 마을로 돌아오면 원래 풍경으로 보인다.
- 지형과 물에는 월드 좌표를, 수목에는 흔들리기 전의 가지 좌표를 쓴다. 근거리 풀잎은 기존 정점과 삼각형 수를 유지하며 윤곽을 바꾼다. 지형 충돌, 자원·몬스터, 시점, 전투 규칙과 HUD를 공유한다.
- 범위 안에서 보는 하늘과 먼 산도 바뀐다. 색 띠와 윤곽을 처리하는 셰이더 비용은 남아 있다. 동일한 드로 콜 수가 GPU 시간의 동일함을 보장하지 않는다.

## 비교 재현

저장소 루트에서 Node와 Playwright, Chromium을 준비한다. 기준 파일은 0cb353a 커밋에서 읽는다.

```sh
npm ci
npm run scripts
git show 0cb353a8c1d55cca29ab1ddcc2013b8b4f1d09ad:index.html > /tmp/surima-base.html
node lab/meadow-a/check.cjs /tmp/surima-base.html index.html /tmp/surima-pair
```

다른 Chromium 경로는 QA_CHROMIUM 환경 변수로 지정한다. PC 960×540 및 터치 390×844에서 난수와 가상 60Hz 시계를 고정한다. 각 환경에서 마을, 야영지, 개울, 비, 경계 중간, 바깥, 복귀, 물 탄, 자동 연계를 검사한다. 화면은 HUD 전의 WebGL 색 버퍼다. 소프트웨어 렌더러의 단일 프레임 소요 시간으로 실기기 FPS를 추정하지 않는다.

## 배포 구조

게임의 실제 변경은 fa66d8f이고 이후 확인용 파일은 빌드에 들어가지 않는다. 독립 Worker는 두 커밋의 단일 HTML을 해시 검사 후 캐시하고, 루트에만 preview.js를 덧붙인다. 배포 시 worker.mjs가 preview.js를 문자열로 읽도록 번들한다. 같은 디렉터리에서 아래 명령으로 단일 모듈을 만들 수 있다.

```sh
node --input-type=module -e 'import fs from "node:fs";const read=f=>fs.readFileSync(f,"utf8");process.stdout.write(read("worker.mjs").replace(/^import preview .*$/m,()=>"const preview="+JSON.stringify(read("preview.js"))+";"))' > /tmp/meadow-preview.mjs
```

기존 music 디렉터리의 여섯 파일은 /music/ 정적 자산으로 연결한다. Worker의 주소와 버전 고정값은 이 비교용이다. 운영 경로나 다른 프리뷰를 덮어쓰지 않는다.
