# 수리마 M4·M5 인수 보고서

[독립 프리뷰](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/) · [연계 실험 바로가기](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=1) · [개발 Draft PR #81](https://github.com/aldol2678/surima/pull/81) · [검수 131건과 근거](CHECKS.md) · [CSV](acceptance.csv) · [전체 증거](evidence/)

**PC와 모바일 터치 모의 범위의 검수 결과** — 신규 131건 통과, 실패·미실행·제외 각각 0건. 기존 룬 92,160행과 시험장 178건도 기준 파일과 일치했다. 사용자 요청에 따라 실기기 검수를 생략했다. 병합과 운영 배포는 별도 승인 대기 중이다.

## 직접 해보기

1. [P1 정중앙](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=1)에서 **새로운 모험** 또는 **이어하기**를 누른다. 연구실의 **연계**로 들어가서 **한 번 쏘기**를 누른다. 주문이 없어도 대여 조합을 쓸 수 있다.
2. 같은 화면에서 P2를 골라 다시 쏜다. 직전 결과에 P1의 번개와 잔량 31, 이번 결과에 P2의 얼음과 잔량 32가 나온다. 6틱 진행으로 무적중 판단 전후를 확인할 수 있다.
3. P3에서 불을 퍼뜨리고 P4에서 방화선을 시험한다. P5는 지면을 껐다 켜서 여울 통과를 비교한다. P6은 번개의 직접 피해와 전도에 의한 감속을 구분해 보여 준다.
4. 실전에서는 마을에서 **마법 연구실 → 연계 → 내 주문으로 맞추기**를 연다. 공방 주문이 있는 칸에 세 자리 룬을 장착하고 연결을 정한다. 연계와 지면은 각각 기본 꺼짐이다. **마을에서 적용**을 누른 뒤 필드에서 시작 칸 A를 직접 시전한다. 다른 주문을 성공적으로 쏘면 대기 중인 후속은 취소된다.

| 연구실에서 P3 실행 | 실제 필드에서 P3 실행 |
|---|---|
| ![대여 실험 결과](evidence/ui-final/pc-p3-after.jpg) | ![불길과 방화선](evidence/field-pc-P3-after.jpg) |

## 범위와 산출물

| 구분 | 확인한 값 |
|---|---|
| 기준 | [#79](https://github.com/aldol2678/surima/pull/79) 병합본과 최신 필드 `ark/title-save-preview-1226` 모두 `5b8e074de79aa9631eeead5bb08ea74959c8e7b9` |
| 설계 | [#80](https://github.com/aldol2678/surima/pull/80) 원격 `ff4232d5e1c2bbbb57871d1aaccbbe1eca827f62`. 문서 7개를 패킷과 대조했고 패킷 체크섬 18개를 확인했다. |
| 구현 | `feat/surima-m45-chain-terrain` → 필드 브랜치. [프리뷰 빌드](https://github.com/aldol2678/surima/commit/41b277d4cbe134e3882b9f7e3f7f8c89dcd4d7b9) `41b277d4cbe134e3882b9f7e3f7f8c89dcd4d7b9` |
| 검수 변경 | `c14d9d2ce71da9f3dee6ee726b41d0126569d4b0`에서 재검수 도구 보완. 그 뒤 보고서와 증거 및 오프라인 검증 도구만 추가했다. 최종 제출 SHA는 [#81 커밋 목록](https://github.com/aldol2678/surima/pull/81/commits)과 PR 본문에서 확인할 수 있다. |
| 기존 운영 HTML | 11,527,167바이트 · SHA-256 `266a74482b396458f4f642675111d253eba900d037773b8f610c8e14cd600f37`. 운영 응답과 별도 #79 작업 트리의 파일이 바이트 단위로 일치했다. |
| 개발 HTML | 11,642,963바이트 · SHA-256 `172538d761ebe2267c4adac5753c3f61815e27f0527d8b896084e9ae2f917593`. 증가량 115,796바이트, 약 1.00%. |
| 배포 | 별도 Cloudflare Worker `surima-m45-chain-terrain-preview`에만 업로드했다. 루트·index·연구실·자유 실험전·P1·P6의 HTML 해시, 음악 6개 HEAD·ETag, 루트 HEAD, 없는 경로 404, POST 405를 확인했다. |

[비교 기록](evidence/scope.log) · [원격 응답](evidence/preview.log) · [파일 목록](manifest.json) · [빌드의 GitHub 빠른 확인](https://github.com/aldol2678/surima/actions/runs/52448414956)

## 변경한 동작

- M4는 한 벌의 A→B→C와 A→D를 지원한다. 룬 펼침·직접 적중·잔흔 반응·지면 변화·4초 무적중을 판정한다. 12·60·180틱 지연, 사건 위치와 전방 조준, 수동 우선, 발사 직전 자격과 수용량 확인을 적용했다. 자동 비용은 60% 올림, 위력은 65%다. 자동 주문은 공방 본체와 장비 효과를 재발동하지 않는다.
- M5는 원소 6종으로 젖음·결빙·점화·해빙·확산·다짐·전도를 처리한다. 2m 간격 최대 48칸으로 제한한다. 자연 날씨, 마을, 다리, 잠긴 구역과 기존 바닥을 보존한다.
- 두 환경은 연계·룬·지면 판정기를 공유한다. 대여 실험은 자원과 표적을 격리한다. 직접 피해와 잔흔 피해를 나누고 단계별 비용, 예약·중단 사유, 지면 변화와 직전 결과를 표시한다.
- 기존 저장 형식을 유지하고 `surima:rune-links:v1`에 설정만 기록한다. 주문·열·룬 불일치 때 자동 연결을 중지한다. 손상·미지원 버전은 원문을 보존하며, 쓰기와 재조회가 실패하면 이전 메모리 설정을 유지한다. 새 모험과 정상 WS1 가져오기는 과거 연결을 해제한다.

## 검수표 요약

| ID | 통과 / 전체 | 핵심 근거 |
|---|---:|---|
| A · 편집·조건 | 25 / 25 | [규칙](evidence/chain.log) · [편집·적용](evidence/ui-final.log) |
| B · 비용·중복·입력 | 22 / 22 | [실전 판정](evidence/chain-field-final.log) · [비용·피해 비교](evidence/chain-balance.json) |
| C · 지면·날씨 | 40 / 40 | [지면 규칙](evidence/terrain.log) · [실제 여울·날씨·적 공격](evidence/terrain-field.log) |
| D · 통합 | 15 / 15 | [대여](evidence/plays.json) · [실전](evidence/field-final.log) · [속도·효과](evidence/ui-playback.log) |
| E · 조작·저장 | 15 / 15 | [저장 왕복](evidence/save.log) · [WS1](evidence/transfer.log) · [10회 왕복](evidence/ui-roundtrip-final.log) |
| R · 회귀·부하·전달 | 14 / 14 | [기준](evidence/baseline.log) · [후보](evidence/regression.log) · [프레임](evidence/perf-solo.json) · [10분](evidence/soak.log) |

## 대여와 필드 대조

대여판은 마력 60, 완충, 회복·장비·공방 본체 피해를 제외한 고정 표적이다. 실전은 원격 HTML 해시를 먼저 대조하고 임시 프로필에 장비와 좌표, 초기 적·지형을 배치했다. 고정된 시드와 60Hz 모의 시계에서 실제 필드의 수동 시전 함수, 이동하는 적, 공방 본체와 회복을 실행했다. 실전 화면의 일시적인 마을 도착 문구는 매 장면 초기화 때 귀환한 흔적이다. 모든 시전 지점은 마을 밖이었다. 실험 UI는 별도 브라우저에서 실제 클릭·키보드·터치 입력으로 재생했다.

| 장면 | 순서 | 대여 잔량 | 필드 시작 / 차감 / 회복 / 종료 | 확인한 결과 |
|---|---|---:|---|---|
| [P1 정중앙](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=1) | 물 → 번개 | 31 | 60.10 / 29.00 / 1.17 / 32.27 | 뇌우 1회, 대안 없음 |
| [P2 빈자리](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=2) | 물 → 얼음 | 32 | 60.07 / 28.00 / 22.70 / 54.77 | 240틱 무적중, 252틱 결빙 1칸, 빙판 반응 없음 |
| [P3 불길](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=3) | 불 → 바람 → 흙 | 17 | 60.10 / 43.00 / 2.90 / 20.00 | 두 칸 확산 후 첫 칸 다짐, 불·흙·불 |
| [P4 방화선](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=4) | 불 → 바람 | 31 | 60.10 / 29.00 / 2.10 / 33.20 | 다진 첫 칸에서 정지, 확산과 흙 후속 0회 |
| [P5 여울](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=5) | 얼음 | 42 | 60.10 / 18.00 / 1.70 / 43.80 | 개울 3칸 결빙, 300틱에 복원 |
| [P6 전도](https://surima-m45-chain-terrain-preview.aldol-lab.workers.dev/?runes=1&trial=links&p=6) | 번개 | 46 | 60.10 / 14.00 / 2.90 / 49.00 | 물기 4칸 소모, 3명 감속, 마지막 물기 유지 |

필드 수치는 PC 기록의 소수 둘째 자리 반올림이다. 관찰 종료 틱은 장면마다 다르고 시전 전에도 회복이 진행된다. [PC 사건](evidence/field-pc.json) · [터치 사건](evidence/field-touch.json) · [PC 독립 스위치·날씨](evidence/integration-pc.json) · [터치 독립 스위치·날씨](evidence/integration-touch.json) · [PC 실험 화면 텍스트](evidence/ui-final/pc-plays.json) · [터치 실험 화면 텍스트](evidence/ui-final/touch-plays.json)

| 장면 | 실험 PC | 실험 터치 | 필드 PC | 필드 터치 |
|---|---|---|---|---|
| P1 | [전](evidence/ui-final/pc-p1-before.jpg) · [후](evidence/ui-final/pc-p1-after.jpg) | [전](evidence/ui-final/touch-p1-before.jpg) · [후](evidence/ui-final/touch-p1-after.jpg) | [전](evidence/field-pc-P1-before.jpg) · [후](evidence/field-pc-P1-after.jpg) | [전](evidence/field-touch-P1-before.jpg) · [후](evidence/field-touch-P1-after.jpg) |
| P2 | [전](evidence/ui-final/pc-p2-before.jpg) · [후](evidence/ui-final/pc-p2-after.jpg) | [전](evidence/ui-final/touch-p2-before.jpg) · [후](evidence/ui-final/touch-p2-after.jpg) | [전](evidence/field-pc-P2-before.jpg) · [후](evidence/field-pc-P2-after.jpg) | [전](evidence/field-touch-P2-before.jpg) · [후](evidence/field-touch-P2-after.jpg) |
| P3 | [전](evidence/ui-final/pc-p3-before.jpg) · [후](evidence/ui-final/pc-p3-after.jpg) | [전](evidence/ui-final/touch-p3-before.jpg) · [후](evidence/ui-final/touch-p3-after.jpg) | [전](evidence/field-pc-P3-before.jpg) · [후](evidence/field-pc-P3-after.jpg) | [전](evidence/field-touch-P3-before.jpg) · [후](evidence/field-touch-P3-after.jpg) |
| P4 | [전](evidence/ui-final/pc-p4-before.jpg) · [후](evidence/ui-final/pc-p4-after.jpg) | [전](evidence/ui-final/touch-p4-before.jpg) · [후](evidence/ui-final/touch-p4-after.jpg) | [전](evidence/field-pc-P4-before.jpg) · [후](evidence/field-pc-P4-after.jpg) | [전](evidence/field-touch-P4-before.jpg) · [후](evidence/field-touch-P4-after.jpg) |
| P5 | [전](evidence/ui-final/pc-p5-before.jpg) · [후](evidence/ui-final/pc-p5-after.jpg) | [전](evidence/ui-final/touch-p5-before.jpg) · [후](evidence/ui-final/touch-p5-after.jpg) | [전](evidence/field-pc-P5-before.jpg) · [후](evidence/field-pc-P5-after.jpg) | [전](evidence/field-touch-P5-before.jpg) · [후](evidence/field-touch-P5-after.jpg) |
| P6 | [전](evidence/ui-final/pc-p6-before.jpg) · [후](evidence/ui-final/pc-p6-after.jpg) | [전](evidence/ui-final/touch-p6-before.jpg) · [후](evidence/ui-final/touch-p6-after.jpg) | [전](evidence/field-pc-P6-before.jpg) · [후](evidence/field-pc-P6-after.jpg) | [전](evidence/field-touch-P6-before.jpg) · [후](evidence/field-touch-P6-after.jpg) |

### 조작과 균형

- PC 1280×720·1440×900, 터치 모의 360×780·390×844·412×915·740×360·844×390에서 버튼, 선택, 지도 및 상하단 접근을 확인했다. 측정한 조작 요소에 44 CSS px 미만, 가로 넘침 및 가려진 고정 버튼이 없었다. [PC 측정](evidence/ui-final/pc-layouts.json) · [터치 측정](evidence/ui-final/touch-layouts.json) · [세로](evidence/ui-final/touch-layout-360.jpg) · [가로](evidence/ui-final/touch-layout-740.jpg)
- [P1 완충 비교](evidence/chain-balance.json)에서 A만, 수동 A+B, 자동 A→B의 총비용은 17·36·29, 피해는 27.04·77.04·59.54, 마력당 피해는 1.59·2.14·2.05, 적중 수는 4·8·8, 다음 수동 시작 가능 틱은 21·111·21이었다. 같은 배치에서 수동은 총피해가 높고 자동은 다음 입력이 빨랐다.
- P2의 수동 개입 시점 8개 중 7개에서 대안을 취소했다. 252틱에는 수동이 먼저 처리되고 253틱에는 이미 자동 주문이 나갔다. 실제 사용자 취소율은 이 표본으로 추정할 수 없다.
- P5는 같은 비용 18, 같은 하천 구간에서 끔 145프레임, 켬 120프레임이었다. 방향 전환 시 관성 이동은 약 0.185m와 0.758m였다. 240~299틱 경고 후 300틱에 원래 물살이 돌아왔다.

## 저장과 기존 회귀

- [#79 → 개발 → #79 → 개발](evidence/save.log)을 같은 출처의 일회용 프로필에서 PC와 터치로 실행했다. 구판으로 돌아간 뒤에도 공방, 룬, 성장, 여정과 실험일지가 같았다. 둘 다 끈 전투에서 수동 피해와 마력·잔흔·장판 기록도 같았다. 불길과 예약이 살아 있을 때 재접속하면 설정만 복원됐다.
- [WS1 이전](evidence/transfer.log)은 구 코드와 확장 코드에서 각각 잘못된 값, 확인 도중 변경, 백업·재접속·저장 공간 부족을 검사했다. 운영 주소 형식의 요청도 브라우저에서 로컬 테스트 HTML로 가로챘다. 사용자 세이브나 실제 운영 저장소에 쓰지 않았다.
- [룬 92,160행](evidence/regression.log)의 SHA-256은 `182533b906b9cdd6482212ac881a803cede5b8b169d324b70d58d8457882e8ce`였다. 시험장 도전 24건(성공 12, 의도한 실패 12), 자유 144건, 경계 10건을 재생해 JSON 세 파일과 CSV 한 파일을 각각 원본과 `cmp`로 대조했다. [기준 실행](evidence/baseline.log) · [기존 시험장 5종](evidence/old-trials.log) · [기존 필드 룬](evidence/runes-field.log)
- [시작·이어하기](evidence/title.log), 마탑 [PC](evidence/tower-pc.log)·[터치](evidence/tower-touch.log), 숲 보스 [1회](evidence/boss-1.log)·[2회](evidence/boss-2.log)·[3회](evidence/boss-3.log)를 확인했다. 숲 보스는 퀘스트와 시작 위치를 고정한 독립 실행 3회로 매회 처치 수 1을 기록했다.
- [타입과 빠른 확인 단위 파일 45개](evidence/unit.log), [Rust 57건 및 WASM·내장 원본 일치](evidence/rust-check.log), [별도 대여·통합 검사](evidence/play-tests.log)가 통과했다. Rust의 기존 `radius` 미사용 경고는 남아 있다.

## 성능과 메모리

Linux, AMD EPYC 9V74, 가용 스레드 4개, Chromium 156.0.8078.79, WebGL 2 ANGLE SwiftShader, 뷰포트 640×360, 저화질 내부 384×216에서 비교했다. 시드 11, 동일한 필드, 조건마다 독립 페이지를 썼다. 측정 순서를 번갈아 바꾸고 예열 1회를 제외한 뒤 조건마다 10회 기록했다. 한 표본에서 게임 갱신 18번과 픽셀 읽기로 완료를 확인하는 렌더링 1프레임을 따로 측정했다. 각 실행을 닫은 뒤 GC를 요청했다.

### [다른 시험을 종료한 뒤의 재측정](evidence/perf-solo.json)

| 조건 | 프레임 중앙값 / p95 (ms) | 갱신 중앙값 / p95 (ms) | GC 후 힙 중앙값 / 최대 (MB) | 정리 후 잔존 최대 |
|---|---:|---:|---:|---:|
| #79 | 558.9 / 1021.4 | 3.4 / 10.5 | 37.042 / 37.806 | 0 |
| off | 529.1 / 936.3 | 3.4 / 12.3 | 37.134 / 37.912 | 0 |
| M4 | 533.6 / 921.2 | 3.7 / 12.5 | 37.282 / 38.092 | 0 |
| M5 | 534.7 / 1188.0 | 3.4 / 12.2 | 37.395 / 38.241 | 0 |
| both | 567.2 / 940.7 | 3.7 / 10.7 | 37.478 / 38.346 | 0 |

### [브라우저 검수를 병행한 첫 측정](evidence/perf.json)

| 조건 | 프레임 중앙값 / p95 (ms) | 갱신 중앙값 / p95 (ms) | GC 후 힙 중앙값 / 최대 (MB) | 정리 후 잔존 최대 |
|---|---:|---:|---:|---:|
| #79 | 1479.5 / 2789.5 | 6.3 / 20.7 | 37.035 / 37.799 | 0 |
| off | 1333.4 / 2037.1 | 6.0 / 26.2 | 37.121 / 37.900 | 0 |
| M4 | 1330.7 / 2225.3 | 7.8 / 31.5 | 37.271 / 38.081 | 0 |
| M5 | 1140.1 / 5450.6 | 5.8 / 22.4 | 37.363 / 38.201 | 0 |
| both | 1010.6 / 2537.7 | 6.3 / 17.5 | 37.478 / 38.345 | 0 |

- 두 기능을 끈 프레임 p95의 #79 대비 변화는 병행 -26.97%, 재측정 -8.33%였다. 두 측정 모두 기획의 +10% 재측정 기준 이내였다. 끈 상태와 기준판의 대응 표본은 드로 콜 및 삼각형 수가 각각 같았다. 단독 실행에서 M5만 켠 프레임 p95는 1,188.0ms로 기준보다 약 16.3% 높았다. M5만 켠 중앙값은 534.7ms로 기준 558.9ms보다 낮아 느린 일부 프레임의 변동성을 잔여 위험으로 남긴다.
- 병행 시 M5 단독 프레임 5,450.6ms가 관찰됐다. 10개 표본에서 최근접 순위 방식의 p95는 최댓값이다. 소프트웨어 렌더링, CPU 경합 및 GPU 동기화가 수치에 영향을 주므로 속도 개선이나 실기기 FPS로 환산하기 어렵다.
- 32마리, 분열 장판 3개, 임시 칸 48개, 예약 1건을 매회 만들고 100회 재시작했다. 예약, 지면, 진입 기록, 전도, 투사체, 장판, 잔흔, 화면 메시 및 사건 로그가 모두 비었다. 추가 애니메이션 프레임 요청 0건, 리스너 순증 0건이었다.
- [실시간 반복](evidence/soak.log)은 터치 390×844에서 623.5초 동안 17회 진행했다. 매회 10초 정지, 정확히 6틱 진행, 필드 시계와 마력 불변을 확인했다. GC 후 힙은 32.848~32.931MB, 3~7회차 대비 마지막 5회 평균 차이는 +16.5kB였다. 리스너는 299개로 일정했다. 이 시간 범위에서 지속 증가나 입력 유실 징후가 없었다.

## 수정과 재검수

| 처음 확인한 문제 | 조치 및 재검수 |
|---|---|
| 작은 화면에서 결과와 편집 도구를 읽기 어렵고 실험 상태를 정리해야 했다. | [fcf3a21](https://github.com/aldol2678/surima/commit/fcf3a213d0aa91bc5c02209bdd3d07b0d7d41590)에서 배치와 종료 처리를 수정했다. [터치 재접속](evidence/ui-final/touch-continued.jpg)과 [회전·취소 10회](evidence/ui-roundtrip-final.log)를 확인했다. |
| 움직이는 투사체의 방향, 자동 주문 자격, 풀밭 위 지면 예고에 보완이 필요했다. | [41b277d](https://github.com/aldol2678/surima/commit/41b277d4cbe134e3882b9f7e3f7f8c89dcd4d7b9)에서 펼침 시점의 이동 방향과 장비 자격 확인, 표시 대비를 개선했다. [실전 판정](evidence/chain-field-final.log)과 [지면](evidence/terrain-field.log)을 재검수했다. |
| [테스트 타입 오류](evidence/type-errors.log), [수동 실패 직전 마력 채집](evidence/chain-field-1.log), [공방 본체의 원래 결빙까지 비교](evidence/terrain-field.1.log) | 테스트 타입과 기록 순서를 고치고 지면 단독 검사와 본체 대조를 분리했다. [단위 검사](evidence/unit.log)와 실전 검사에서 통과했다. |
| 저장 비교 시점과 카메라 방향이 달랐다. [1차](evidence/save-first.log) · [2차](evidence/save-second.log) | 같은 수동 행동 이후로 채집 시점을 맞추고 수풀을 조준했다. [PC·터치 왕복](evidence/save.log)을 재실행했다. |
| [부하 장면 설정](evidence/perf-stress-probe.log)이 다음 표본에 영향을 줬고 [HEAD 길이](evidence/preview-head-first.log)가 비어 있었다. | [c14d9d2](https://github.com/aldol2678/surima/commit/c14d9d2ce71da9f3dee6ee726b41d0126569d4b0)에서 브라우저 문맥을 분리하고 HEAD의 자산 ETag와 업로드 목록을 대조했다. |
| [새로고침](evidence/soak-first.log), [필드 첫 로딩](evidence/field-navigation-first.log), [저장 이전](evidence/transfer-first.log) 도중 브라우저 제한 시간 초과 | 로딩 여유를 늘리고 저장 이전은 소프트웨어 합성으로 다시 재생했다. 판정 틱과 비용을 유지한 채 전체 부하 구간과 PC·터치 시나리오를 재검수했다. |
| 동시 검사 중 경로 탐색이 400ms를 넘었다. [752ms](evidence/route-first.log) · [599ms](evidence/route-retry.log) | 부하를 줄인 뒤 기존 검사 그대로 재실행했다. [지형 59ms, 목적지 11.3ms](evidence/unit.log)로 통과했다. |

## 남는 위험과 복구

- 프리뷰와 운영은 서로 다른 출처다. 브라우저 저장은 자동 이전되지 않는다. WS1로 기존 진행을 옮겨도 새 연계 설정은 대상 마을에서 다시 적용해야 한다.
- 기기 발열, 하드웨어 GPU, iOS Safari 등은 측정하지 않았다. 10분을 넘는 장시간 세션과 실제 플레이어의 취소 빈도는 추가 관찰이 필요하다.
- 문제가 생기면 마을에서 연계와 지면을 각각 끄고 재현한다. LAND 조건이 연결된 상태에서 지면을 끄면 연계도 꺼진다는 확인이 나온다. 손상된 설정은 원문을 따로 백업하고 해당 키만 복구한다. 기존 진행 전체를 삭제할 필요가 없다.
- 진행 테스트는 일회용 프로필과 정해진 배치에서 수행했다. 실제 사용자 기록은 수집하지 않았다. 운영, 기획 PR과 다른 개발 브랜치는 유지했다.

[재현 명령](REPRODUCE.md) · [검수표](acceptance.csv) · [증거 파일 무결성](SHA256SUMS)
