# 운영판 사본과 웹 빌드의 화면 비교

[전체 검수](README.md) · [측정 코드](profiles.mjs) · [원본 화면과 조작 기록](evidence/screens)

A는 운영 HTML과 같은 필드 `0cb353a`, B는 `b057a20`의 웹 사본이다. 두 쪽 모두 로컬 HTTP와 같은 Chromium에서 시드 11로 실행했다. 맑은 날씨를 고정하고 한 걸음 움직인 뒤 필드와 마법 공방을 캡처했다. 같은 지역이라도 입력을 처리한 프레임에 따라 인물의 위치와 애니메이션은 조금씩 다르다.

## 확인한 동작

- 모든 조합에서 같은 위치를 연속 두 번 눌렀다. 신뢰된 `pointerdown` 두 건, 시작 단추 클릭 한 건, 필드 생성 한 건이었다. W 또는 조이스틱으로 좌표가 실제로 바뀌었다.
- 터치 조작 영역은 지형 마법을 접으면 11개, 펼치면 14개다. 각 영역의 폭·높이 44 CSS px 이상, 중앙점 입력 가능 여부, 원형 단추의 겹침과 화면 이탈을 검사했다. 6개 터치 조합에서 문제 0건이었다.
- A는 PNG 7개를 HTML에 내장한다. B는 512×512 원본에서 160×160 무손실 WebP를 만들고 같은 그림을 HUD와 공방에서 공유한다. B의 아이콘 요청은 타이틀 0건, 필드 4건이었다. 공방에 들어갈 때 같은 경로를 다시 요청하지 않았다. 불·물·바람·흙 그림과 각 속성의 모양을 구별할 수 있다. 공방의 두 마법 그림에 픽셀이 있고 가로 넘침은 없었다.
- PC와 390×844에서 6서클 시험 캐릭터로 `needle-staff` 장비, 해금된 기술, 룬, 주문 칸, 공방 석재 42개를 저장했다. 타이틀로 나가 새로고침하고 ‘이어하기’를 누른 뒤 값이 일치했다. 각 기록에 저장 전후와 브라우저 오류가 들어 있다.

## PC 1280×720 · DPR 1

[A 타이틀](evidence/screens/A-pc-title.jpg) · [B 타이틀](evidence/screens/B-pc-title.jpg) · [A 기록](evidence/screens/A-pc.json) · [B 기록](evidence/screens/B-pc.json)

| A 운영판 | B 웹 사본 |
|---|---|
| ![A PC 필드](evidence/screens/A-pc-field.jpg) | ![B PC 필드](evidence/screens/B-pc-field.jpg) |
| ![A PC 공방](evidence/screens/A-pc-shop.jpg) | ![B PC 공방](evidence/screens/B-pc-shop.jpg) |

## 세로 터치 390×844 · DPR 3

[A 타이틀](evidence/screens/A-touch-title.jpg) · [B 타이틀](evidence/screens/B-touch-title.jpg) · [A 기록](evidence/screens/A-touch.json) · [B 기록](evidence/screens/B-touch.json)

| A 운영판 | B 웹 사본 |
|---|---|
| ![A 세로 필드](evidence/screens/A-touch-field.jpg) | ![B 세로 필드](evidence/screens/B-touch-field.jpg) |
| ![A 세로 공방](evidence/screens/A-touch-shop.jpg) | ![B 세로 공방](evidence/screens/B-touch-shop.jpg) |

## 소형 터치 320×568 · DPR 1

[A 기록](evidence/screens/A-small.json) · [B 기록](evidence/screens/B-small.json)

| A 운영판 | B 웹 사본 |
|---|---|
| ![A 소형 필드](evidence/screens/A-small-field.jpg) | ![B 소형 필드](evidence/screens/B-small-field.jpg) |
| ![A 소형 공방](evidence/screens/A-small-shop.jpg) | ![B 소형 공방](evidence/screens/B-small-shop.jpg) |

## 가로 터치 844×390 · DPR 1

[A 기록](evidence/screens/A-landscape.json) · [B 기록](evidence/screens/B-landscape.json)

| A 운영판 | B 웹 사본 |
|---|---|
| ![A 가로 필드](evidence/screens/A-landscape-field.jpg) | ![B 가로 필드](evidence/screens/B-landscape-field.jpg) |
| ![A 가로 공방](evidence/screens/A-landscape-shop.jpg) | ![B 가로 공방](evidence/screens/B-landscape-shop.jpg) |

이 비교는 화면·입력 검사다. 프레임을 제어하는 시험용 봇을 사용했으므로 로딩 시간 표본과 분리했다. Galaxy S24 실기기는 미실행이다.
