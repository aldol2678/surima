# 브라우저 회귀

[전체 검수와 재현](README.md) · [빌드와 규칙](RULES.md) · [화면 비교](SCREENS.md) · [주문·음향·복구](ASSETS.md)

게임 구현 `b057a2058e87fe12b424241e01b742e2d3b10c83`을 Chromium 156.0.8078.79와 Mesa llvmpipe에서 확인했다. 각 실행은 독립 프로필이다. 타이틀의 기존 HTML 주입 방식을 유지했고, 추가 HTTP 시험에서는 매니페스트에 따라 웹 출력만 제공했다. 실기기와 공개 프리뷰는 미실행이다.

## 패킷 지정 브라우저 시험 6개

| 시험 | 결과 | 확인한 범위 |
|---|---|---|
| [title-field.js](evidence/browser/run7.log) | PASS | PC 이동, 정지 메뉴 포커스·장비 단축키, 터치 필드·공방·안내, 동일 출처 모드별 저장 분리 |
| [title-transfer.js](evidence/browser/run7.log) | PASS | 확장 WS1 터치, 구형 WS1 PC, 잘린 입력과 잘못된 필드, 확인 중 코드 변경, 재접속, 백업 복구, 할당량 오류, 원본 보존 |
| [title-modes.js](evidence/browser/run7.log) | PASS | 필드·던전·자유·침공·공방 단추와 진입 |
| [title-renewal.js](evidence/browser/run7.log) | PASS | 1280×720, 390×844, 320×568, 568×320에서 설정·안내·이전·로딩 진행·중복 진입·저장·실패 복구 |
| [sheets.e2e.js](evidence/browser/run8.log) | PASS | 원래 시험과 웹 HTTP 모두 PC·터치에서 불 탄, 보스 경고와 내려찍기, 날씨, 표시 제한, 해제 |
| [m45-field.e2e.cjs](evidence/browser/run8.log) | PASS | 단일 HTML과 웹 HTTP 모두 응답 해시, P1~P6 실전, D07~D11 및 D13 |

기존 시험의 검증식과 제한 시간은 유지했다. 추가 HTTP 실행은 [web-suite.cjs](web-suite.cjs)에서 봇의 제공 주소와 실행 환경만 바꾼다. 고정 프레임과 픽셀 읽기가 포함된 시험은 첫 이동 시간 측정에서 제외했다.

## 저장과 이동

- [이전 기록](evidence/transfer.json)에서 PC와 터치 각각 운영판 사본 → 웹 빌드 → 운영판 사본으로 옮겼다. 서로 다른 로컬 포트 세 개를 썼다. 석재 42개, 반대 순서로 장착한 주문, 의뢰·사냥 기록, 지도 세 칸, 염색, 날씨, 던전 안내, 시트와 눈부심 설정을 대조했다. 잘린 코드를 거부했고 정상 코드도 두 번째 확인 전까지 기존 저장이 바뀌지 않았다. 재접속 후 출발지와 두 도착지의 상태가 일치했다.
- 기존 시험에 제공한 구형 HTML은 커밋 `29eb71e699224351cfbeb2d830297e1b8de5c913`의 Git 객체 `7a7b06c205b40f9d5c7bb209747a58a63b145f8d`와 같다. 실제 이용자 저장이나 시스템 클립보드를 읽지 않았다.
- [필드 입력](SCREENS.md)에서 네 화면의 두 번 누르기와 6서클 재접속, [PC 포인터](evidence/pointer.json)에서 최초 잠금, 거부, 예외, 입장 실패와 연구실 직행을 확인했다. 초기 실패는 [재현 기록](evidence/preflight/README.md)에 남겼다. 브라우저가 잠금을 거부할 때는 자유 마우스로 이동하고 Esc로 정지할 수 있다.
- [마탑 귀환](evidence/tower.json)에서 운영판 사본과 웹 사본의 PC·소형 터치 네 조합이 통과했다. 1층에서 승강기로 6층으로 이동한 뒤 마을에 돌아오면 좌표 (2, 1.7, −43), 카메라 수평각 3.1416, 수직각 −0.15가 복원됐다. 이동 후 두 쪽 모두 캐릭터 z가 −40.2882였고 카메라가 따라왔다. [첫 시도](evidence/browser/run7.log)의 PC 조작 경로 오류와 [재실행](evidence/browser/run8.log)을 함께 보존했다.
