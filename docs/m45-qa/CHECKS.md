# 수리마 M4·M5 항목별 검수 결과

[인수 보고서](README.md) · [검수표 CSV](acceptance.csv) · [재현 명령](REPRODUCE.md)

## A · 연계 편집과 조건

| ID | 입력·상황 | 실제 결과 | 판정 | 근거 |
|---|---|---|---|---|
| A01 | 이전 저장본으로 처음 진입 | 구판 네 주문의 ID·룬·비용을 비교했다. 처음 두 스위치가 모두 꺼졌다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) |
| A02 | A와 B만 지정해 저장 | 편집기에서 A와 B만 저장했다. A만 연계 시작 가능했고 C는 비었다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) · [pc-editor](evidence/ui-final/pc-editor.json) · [touch-editor](evidence/ui-final/touch-editor.json) |
| A03 | 서로 다른 네 칸으로 HIT와 대안, B→C 구성 | 같은 네 칸으로 중앙에서는 A→B→C, 빈자리에서는 A→D가 기록됐다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) · [pc-editor](evidence/ui-final/pc-editor.json) · [touch-editor](evidence/ui-final/touch-editor.json) |
| A04 | A→A, A→B→A, 동일 주문 복제 각각 시도 | 자기 참조·회귀·같은 ID의 두 슬롯을 거부하고 직전 저장 문자열을 유지했다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) · [pc-editor](evidence/ui-final/pc-editor.json) · [touch-editor](evidence/ui-final/touch-editor.json) |
| A05 | B 없이 C를 넣거나 B 뒤 대안 설정 | B 제거 확인 후 C와 D 입력이 사라졌다. 잘못된 중첩 분기도 거부했다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) · [pc-editor](evidence/ui-final/pc-editor.json) · [touch-editor](evidence/ui-final/touch-editor.json) |
| A06 | 빈칸·무룬·마법서·직업·장비·잠금 주문 각각 지정 | 빈칸과 무룬 및 부적격 유형에 안내가 표시됐다. 설정 거부 시 저장과 비용이 그대로였다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) |
| A07 | 마을 밖 또는 대여 중 적용 | 마을 밖에서 적용이 거부됐다. 대여 실험 중에는 적용이 숨겨지고 필드 저장이 유지됐다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) · [필드 연계](evidence/chain-field-final.log) |
| A08 | B가 든 칸을 직접 수동 시전 | B 수동 입력 후 C가 나오지 않았다. 실행 중 수동 입력으로 기존 예약도 중단됐다. | 통과 | [연계](evidence/chain.log) · [편집](evidence/ui-final.log) · [pc-editor](evidence/ui-final/pc-editor.json) · [touch-editor](evidence/ui-final/touch-editor.json) |
| A09 | OPEN으로 빈 땅에 지뢰 설치 | 빈 지뢰가 펼쳐지는 순간에만 예약됐다. 폭발 대상은 없었다. | 통과 | [연계](evidence/chain.log) |
| A10 | 접촉 실패로 소멸한 룬에 OPEN | 접촉 조건이 끝내 충족되지 않아 발사 뒤 소멸했고 OPEN은 0회였다. | 통과 | [연계](evidence/chain.log) |
| A11 | HIT 대상 후보의 실제 피해가 0 | 직접 피해 전후 HP가 같을 때 예약이 생기지 않았다. | 통과 | [연계](evidence/chain.log) |
| A12 | 직접 pulse로 마지막 HP 소진 | 마지막 HP가 소진된 피격점이 고정됐다. 표적 이동과 사망 뒤에도 좌표가 같았다. | 통과 | [연계](evidence/chain.log) |
| A13 | 본체·반사·화상·잔흔 피해만 각각 발생 | 반사·공방 본체·화상으로 HP가 줄어도 후속은 0회였다. 잔흔 반응 피해도 직접 적중에서 제외됐다. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) |
| A14 | PAIR로 유효한 다른 시전 잔흔 소비, 적 0 | 다른 시전의 잔흔이 소모돼 빈 지면에서도 해당 단계 PAIR 예약이 한 번 발생했다. | 통과 | [연계](evidence/chain.log) |
| A15 | 같은 시전 잔흔·반응 없는 쌍·생성만 한 잔흔 각각 준비 | 동일 시전 ID, 반응 없는 원소, 잔흔 생성에서는 PAIR가 발생하지 않았다. | 통과 | [연계](evidence/chain.log) |
| A16 | LAND 지면 끔 또는 물 주문에 점화 지정 | 지면 해제와 물→점화 설정 모두 저장을 거부했다. | 통과 | [연계](evidence/chain.log) |
| A17 | 지면 비활성 중 HIT·OPEN·PAIR 실행 | 지면을 끄고 HIT·OPEN·PAIR로 후속을 각각 실행했다. | 통과 | [연계](evidence/chain.log) |
| A18 | 분열 세 갈래가 같은 틱에 다른 적 명중 | 피해를 역순으로 제출해도 분열 생성순의 첫 후보가 선택됐다. | 통과 | [연계](evidence/chain.log) |
| A19 | 같은 갈래에서 거리 다른 2명과 동거리 2명 | 여러 후보 중 가까운 적이 앞섰고 거리가 같으면 낮은 ID가 선택됐다. | 통과 | [연계](evidence/chain.log) |
| A20 | 별비 3회·마법진 4회·다수 표적 | 별비와 마법진의 반복 타격에서 각각 예약과 후속 비용이 한 번이었다. | 통과 | [연계](evidence/chain.log) |
| A21 | 무적중으로 지뢰 대기, 239틱에 확인 | 239틱까지 빈 지뢰에 대한 대안은 발사되지 않았다. | 통과 | [연계](evidence/chain.log) |
| A22 | 최초 직접 피해가 240틱, HIT와 대안 동시 설정 | 240틱 직접 적중을 먼저 집계했다. B만 실행됐다. | 통과 | [연계](evidence/chain.log) |
| A23 | 최초 직접 피해가 241틱 | 241틱 직접 적중은 이전 틱에 선택한 D를 바꾸지 못했다. | 통과 | [연계](evidence/chain.log) |
| A24 | 펼침 없이 240틱이 지난 EMPTY | 첫 펼침이 없던 EMPTY는 최초 조준점을 사용했다. | 통과 | [연계](evidence/chain.log) |
| A25 | B의 조건이 끝내 미성립 | B의 조건이 끝내 성립하지 않아 A·B만 차감됐다. | 통과 | [연계](evidence/chain.log) |

## B · 예약과 비용

| ID | 입력·상황 | 실제 결과 | 판정 | 근거 |
|---|---|---|---|---|
| B01 | 지연 0.2초·1초·3초로 같은 사건 재현 | 세 지연값에서 사건 뒤 12·60·180틱에 한 번씩 등록됐다. | 통과 | [연계](evidence/chain.log) · [chain-balance](evidence/chain-balance.json) |
| B02 | 마감 직전 사건 2회와 3초 지연 두 번 | 두 단계 모두 경계 틱에 접수한 뒤 840틱에 끝나고 예약이 비었다. | 통과 | [연계](evidence/chain.log) |
| B03 | 시작 39, 회복 없음, M4 계산 예시 적용 | 39에서 A·B를 차감해 11이 남았다. C는 1 부족으로 정지했다. | 통과 | [연계](evidence/chain.log) |
| B04 | 시작 40, 회복 없음, 같은 예시 적용 | 40에서는 C까지 발사해 잔량 0이 됐다. | 통과 | [연계](evidence/chain.log) |
| B05 | 후속 최종 비용 10.00과 10.01 | 10과 10.01의 자동 비용이 각각 6과 7이었다. | 통과 | [연계](evidence/chain.log) |
| B06 | HIT 확정 뒤 B 마력 부족, D는 저렴함 | HIT 선택 뒤 B 비용이 부족해도 D를 시도하지 않았다. | 통과 | [연계](evidence/chain.log) |
| B07 | A 충전 89%와 90%, B가 완충 룬 | 89%와 90%에서 후속의 펼침 여부가 갈렸다. 두 발사 모두 비용을 차감했다. | 통과 | [연계](evidence/chain.log) |
| B08 | A와 B가 완충, 분열 반복 명중 | 분열 반복 적중에서도 수동은 최대 1회만 환급됐다. 자동은 0회였다. | 통과 | [연계](evidence/chain.log) · [chain-balance](evidence/chain-balance.json) |
| B09 | 동일 충전으로 B와 C의 기준 위력 100 | B와 C 각각 독립된 위력 65로 룬에 전달됐다. | 통과 | [연계](evidence/chain.log) · [chain-balance](evidence/chain-balance.json) |
| B10 | B 후속을 비법·장비 장착 중 발사 | 장비와 굴뚝 비법을 갖춘 후속의 구조 피해가 0이었다. 수동 후딜과 장비 호출이 늘지 않았다. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) · [chain-balance](evidence/chain-balance.json) |
| B11 | 적 하나를 후속으로 처치 | 자동 처치 한 번에서 사망·드롭·전리품이 각각 한 번이었고 중복 적중 보상은 없었다. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) · [chain-balance](evidence/chain-balance.json) |
| B12 | 투사체 16개에서 분열 후속 시도 | 16개 상태에서 분열 전체를 거부하고 투사체와 마력을 유지했다. | 통과 | [연계](evidence/chain.log) |
| B13 | 투사체 15개에서 분열 후속 시도 | 15개 상태에서 분열 3개가 등록됐다. 차감은 한 번이었다. | 통과 | [연계](evidence/chain.log) |
| B14 | 예약 만기 틱에 수동 주문 성공 | 만기와 같은 틱의 성공한 수동 입력이 우선했다. 이전 후속은 지불하지 않았다. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) · [chain-balance](evidence/chain-balance.json) |
| B15 | 수동 입력이 빈칸 등으로 실패 | 실패한 수동 입력은 유효한 예약을 바꾸지 않았다. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) · [chain-balance](evidence/chain-balance.json) |
| B16 | 예약 중 새 A 발사 후 과거 지뢰 폭발 | 새 A 뒤에 온 과거 지뢰 사건이 새 실행에 들어가지 않았다. | 통과 | [연계](evidence/chain.log) |
| B17 | 발생 직후 적이 이동·사망 | 처치 뒤에도 사건점이 바뀌지 않았다. 새 출발점은 발사 순간에 정해졌다. | 통과 | [연계](evidence/chain.log) |
| B18 | 앞으로 4m, +x 방향과 사건점 (8,0) | +x 방향으로 (8,0)에서 (12,0)을 겨눴다. | 통과 | [연계](evidence/chain.log) |
| B19 | 후속 거리 0.099m·0.1m·16m·16.001m | 0.099와 16.001은 취소됐고 0.1과 16은 등록됐다. | 통과 | [연계](evidence/chain.log) |
| B20 | 금지 지면 또는 무방향 앞으로 예약 | 금지 구역 또는 방향이 없는 전방 발사는 사유를 남기고 비용 없이 끝났다. | 통과 | [연계](evidence/chain.log) |
| B21 | 예약 중 메뉴를 열어 실제 10초 경과 | 메뉴를 10초 이상 열어도 남은 11틱이 보존됐다. 복귀 후 12틱째 한 번 발사됐다. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) |
| B22 | 사망·귀환·새 게임·연습·장착 칸의 주문 교체 | 귀환·사망·새 모험·주문 교체와 연습 전환 후 재발사가 없었다. 연습은 저장소의 모드 프리뷰 생성기로 격리 검사. | 통과 | [연계](evidence/chain.log) · [필드 연계](evidence/chain-field-final.log) · [save](evidence/save.log) |

## C · 지면 생성과 충돌

| ID | 입력·상황 | 실제 결과 | 판정 | 근거 |
|---|---|---|---|---|
| C01 | x=−1.001, −1, 0.999, 1 경계에 생성 | 경계 네 입력에서 셀 번호 −1, 0, 0, 1을 얻었다. | 통과 | [지면](evidence/terrain.log) |
| C02 | 마을·잠긴 지역·벽·다리·보스 기믹·지도 밖 | 마을·잠금·벽·다리·기믹·외곽에서 지면 생성을 거부했다. 원래 높이는 유지됐다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C03 | 분열·부착·마법진의 반복 전개 | 분열 첫 갈래, 부착, 반복 장판에서 시전당 1건만 기록됐다. 부착 이동 뒤에도 칸이 고정됐다. | 통과 | [지면](evidence/terrain.log) · [실험](evidence/play-tests.log) · [필드 연계](evidence/chain-field-final.log) |
| C04 | 룬 미발동·적 주문·본체만 각각 실행 | 미발동과 본체 전용 입력은 지면 사건이 없었다. 적의 포자 착탄과 룬 없는 얼음탄도 지면을 만들지 않았다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) · [실험](evidence/play-tests.log) · [필드 연계](evidence/chain-field-final.log) |
| C05 | 마른 수풀에 물 | 마른 수풀에서 젖음 1건과 종료 360틱을 기록했다. | 통과 | [지면](evidence/terrain.log) |
| C06 | 같은 칸에 100틱 뒤 물 재사용 | 100틱 뒤 갱신 시 종료만 460틱으로 연장됐다. | 통과 | [지면](evidence/terrain.log) |
| C07 | 임시 물기에 적 진입 후 이탈 | 발이 젖은 칸 위에 있을 때만 룬 젖음이 성립했다. 몸의 젖음은 0으로 유지됐다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C08 | 개울·자연적으로 젖은 바닥에 물 사용 | 개울과 자연 물기에 추가 칸이 생기지 않았다. | 통과 | [지면](evidence/terrain.log) |
| C09 | 같은 틱 마른 땅에 물→얼음과 역순 | 같은 틱 물→얼음은 얼음길, 역순은 물기 하나가 남았다. | 통과 | [지면](evidence/terrain.log) |
| C10 | 임시 물기를 얼리고 299·300틱 확인 | 299틱에 얼음길이 있었고 300틱에 비었다. 이전 물기는 돌아오지 않았다. | 통과 | [지면](evidence/terrain.log) |
| C11 | 한파가 얼린 개울에 불 또는 흙 | 자연 결빙 상태에서 불과 흙 입력을 거부하고 얼음이 유지됐다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C12 | 개울을 따라 연속 물칸 7개 가운데 얼음 | 연속 개울에서 중심과 양쪽 두 칸씩 총 5칸을 한 번에 결빙했다. | 통과 | [지면](evidence/terrain.log) |
| C13 | 개울 한쪽에 보호 구조물 배치 | 앞을 막자 중심과 뒤 두 칸만 얼었다. | 통과 | [지면](evidence/terrain.log) |
| C14 | 얼음길 239·240·300틱에 발판 확인 | 239틱에 경고가 없고 240~299틱에 1초 경고가 표시됐다. 300틱에 높이 변화 없이 물살이 돌아왔다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C15 | 물기 위 얼음에 불 | 임시 얼음을 녹여 180틱 물기를 만들었다. 추가 점화는 없었다. | 통과 | [지면](evidence/terrain.log) |
| C16 | 개울 위 임시 얼음에 불 | 개울 위 얼음을 녹이자 임시 칸 없이 개울이 드러났다. | 통과 | [지면](evidence/terrain.log) |
| C17 | 임시 물기에 불만 한 번 | 불 한 번으로 물기가 사라졌다. 점화·해빙은 없었다. | 통과 | [지면](evidence/terrain.log) |
| C18 | 마른 수풀에 불 | 불길 수명 180틱과 첫 진입 시 연소 1초를 확인했다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C19 | 같은 불길에 적 재진입 또는 불길 연장 | 재진입과 갱신에서 연소를 반복 적용하지 않았다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C20 | 기존 연소 2초인 적이 불길 통과 | 기존 2초 연소가 줄지 않았다. | 통과 | [지면](evidence/terrain.log) |
| C21 | 비·소나기·젖은 수풀·다진 흙에 불 | 비·소나기·젖은 땅·다짐이 점화를 막았다. 기존 날씨 규칙 검사도 통과했다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) · [unit](evidence/unit.log) |
| C22 | 가뭄 들불과 같은 칸에 룬 불길 시도 | 가뭄 들불이 유지됐고 같은 자리의 임시 불은 거부됐다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) · [unit](evidence/unit.log) |
| C23 | 임시 불에 물과 흙을 각각 사용 | 불 위에 물과 흙을 각각 적용해 물기와 다짐으로 바뀌었다. | 통과 | [지면](evidence/terrain.log) |
| C24 | 불길 앞에 연속 마른 수풀 3칸과 동쪽 바람 | 동쪽 앞 두 칸에 120틱 불을 만들었다. 원점 수명은 유지되고 사건은 1건이었다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C25 | 비어 있는 수풀 또는 자연 들불에 바람 | 빈 수풀과 자연 들불에서는 바람 확산이 없었다. | 통과 | [지면](evidence/terrain.log) |
| C26 | 대각선 방향 (1,1)·(−1,1) 바람 | 대각선 동률을 x축으로 처리해 양쪽 부호가 맞았다. | 통과 | [지면](evidence/terrain.log) |
| C27 | 불 앞에 젖음·다짐·벽·기존 불 각각 배치 | 물기·다짐·벽·기존 불 첫 칸에서 확산이 멎었다. 뒤 칸은 비었다. | 통과 | [지면](evidence/terrain.log) |
| C28 | 새로 확산한 불을 120틱 방치 | 120틱에 확산 불길이 끝났고 자발적인 추가 확산은 없었다. | 통과 | [지면](evidence/terrain.log) |
| C29 | 진흙 위 다짐 후 359·360틱 확인 | 359틱까지 진흙 감속을 해제하고 360틱에 원래 계수로 돌아왔다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C30 | 흙으로 다진 뒤 물 사용 | 다짐에 물을 쓰자 360틱 물기만 남았다. | 통과 | [지면](evidence/terrain.log) |
| C31 | 이어진 수원에 전도, 적 0 | 대상 없는 전도는 물기를 그대로 두었다. | 통과 | [지면](evidence/terrain.log) |
| C32 | 십자형 물기 다섯 칸에 일반 적 하나씩 | 십자형에서 중심·동·북·서를 방문해 앞 3명만 늦추고 남쪽 물기를 남겼다. | 통과 | [지면](evidence/terrain.log) |
| C33 | 전도 경로에 얼음·다짐 또는 마른 칸 | 얼음·다짐·마른 바닥 뒤까지 전도가 건너가지 않았다. | 통과 | [지면](evidence/terrain.log) |
| C34 | 전도 대상이 보스·면역·죽음·보류 상태 | 보스·면역·사망·보류 대상은 제외됐다. 일반 적만 선택됐다. | 통과 | [지면](evidence/terrain.log) |
| C35 | 전도 적중 직후와 35·36틱에 확인 | 적중·35·36틱 속도 계수가 0.5·0.5·1이었다. 전도로 인한 HP 변화는 0이었다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |
| C36 | 더 강한 2초 감속을 가진 적 하나만 전도 범위에 존재 | 기존 2초 강한 감속을 유지하고 물기를 소모하지 않았다. | 통과 | [지면](evidence/terrain.log) |
| C37 | 한파 전환과 소나기 각각 재현 | 한파·소나기가 임시 상태를 지웠다. 날씨만으로 연계가 열리지 않았다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) · [unit](evidence/unit.log) |
| C38 | 활성 47칸에서 두 칸 확산 | 47칸에서 확산은 1칸만 추가됐다. 상한 48칸과 사건 1건을 확인했다. | 통과 | [지면](evidence/terrain.log) |
| C39 | 48칸 상태의 신규 생성과 같은 칸 갱신 | 48칸에서 새 칸은 거절하고 기존 칸만 갱신했다. 다른 칸의 퇴출은 없었다. | 통과 | [지면](evidence/terrain.log) |
| C40 | 귀환·사망·실험 닫기·지면 끄기 반복 | 귀환·사망·장면 전환·지면 해제 뒤 칸·진입 기록·전도·표시와 예약이 모두 비었다. | 통과 | [지면](evidence/terrain.log) · [필드 지면](evidence/terrain-field.log) |

## D · 통합 실험

| ID | 입력·상황 | 실제 결과 | 판정 | 근거 |
|---|---|---|---|---|
| D01 | P1 정중앙 | 대여 잔량 31. 필드에서도 12틱에 번개가 나가고 뇌우가 한 번 발생했다. D는 없었다. 마력 잔량은 대여 기준. 실제 필드는 회복량 별도 계산. | 통과 | [실험](evidence/play-tests.log) · [plays](evidence/plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) · [pc-p1-after](evidence/ui-final/pc-p1-after.jpg) · [touch-p1-after](evidence/ui-final/touch-p1-after.jpg) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) |
| D02 | P2 빈자리 | 대여 잔량 32. 필드와 대여 모두 240틱에 대안을 선택하고 252틱에 얼음길 1칸을 만들었다. 잔흔 반응은 없었다. 마력 잔량은 대여 기준. 실제 필드는 회복량 별도 계산. | 통과 | [실험](evidence/play-tests.log) · [plays](evidence/plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) · [pc-p2-after](evidence/ui-final/pc-p2-after.jpg) · [touch-p2-after](evidence/ui-final/touch-p2-after.jpg) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) |
| D03 | P3 불길 | 대여 잔량 17. 물리 좌표가 다른 두 환경에서 불·다짐·불 순서와 후속 2회를 확인했다. 마력 잔량은 대여 기준. 실제 필드는 회복량 별도 계산. | 통과 | [실험](evidence/play-tests.log) · [plays](evidence/plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) · [pc-p3-after](evidence/ui-final/pc-p3-after.jpg) · [touch-p3-after](evidence/ui-final/touch-p3-after.jpg) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) |
| D04 | P4 방화선 | 대여 잔량 31. 미리 다진 칸에서 바람이 막혔다. 추가 점화와 흙 후속은 없었다. 마력 잔량은 대여 기준. 실제 필드는 회복량 별도 계산. | 통과 | [실험](evidence/play-tests.log) · [plays](evidence/plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) · [pc-p4-after](evidence/ui-final/pc-p4-after.jpg) · [touch-p4-after](evidence/ui-final/touch-p4-after.jpg) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) |
| D05 | P5 여울 | 대여 잔량은 양쪽 42. 필드에서 같은 비용 18로 0칸과 3칸을 비교했다. 통과에 각각 145·120프레임이 걸렸다. 마력 잔량은 대여 기준. 실제 필드는 회복량 별도 계산. | 통과 | [실험](evidence/play-tests.log) · [plays](evidence/plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) · [pc-p5-after](evidence/ui-final/pc-p5-after.jpg) · [touch-p5-after](evidence/ui-final/touch-p5-after.jpg) · [필드 지면](evidence/terrain-field.log) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) |
| D06 | P6 전도 | 대여 잔량 46. 두 환경 모두 물기 4칸을 소비하고 3명만 감속시켰다. 마지막 물기는 유지됐다. 마력 잔량은 대여 기준. 실제 필드는 회복량 별도 계산. | 통과 | [실험](evidence/play-tests.log) · [plays](evidence/plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) · [pc-p6-after](evidence/ui-final/pc-p6-after.jpg) · [touch-p6-after](evidence/ui-final/touch-p6-after.jpg) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) |
| D07 | 물 LAND 젖음 → 얼음 12틱 후 발사 | 젖음 뒤 12틱에 얼음을 발사했다. 빙판 반응과 지면 결빙이 각각 1회였다. | 통과 | [실험](evidence/play-tests.log) · [integration-pc](evidence/integration-pc.json) · [integration-touch](evidence/integration-touch.json) |
| D08 | LAND 조건으로 같은 칸의 물기를 갱신 | 젖음 갱신은 새 사건으로 잡히지 않아 후속 0회였다. | 통과 | [실험](evidence/play-tests.log) · [integration-pc](evidence/integration-pc.json) · [integration-touch](evidence/integration-touch.json) |
| D09 | 예약 중 대상 지면이 만료 | 예약은 남았고 180틱에 바람은 발사됐다. 만료된 불길에서는 확산이 없었다. | 통과 | [실험](evidence/play-tests.log) · [integration-pc](evidence/integration-pc.json) · [integration-touch](evidence/integration-touch.json) |
| D10 | 지면만 켜고 수동 물·얼음 시전 | 지면만 켠 상태에서 수동 물과 얼음이 각각 작동했다. 얼음은 수동 비용 18이었다. | 통과 | [실험](evidence/play-tests.log) · [integration-pc](evidence/integration-pc.json) · [integration-touch](evidence/integration-touch.json) |
| D11 | M4만 켜고 P1 실행 | 연계만 켠 상태에서 HIT와 뇌우가 각 1회였고 임시 지면은 비었다. | 통과 | [실험](evidence/play-tests.log) · [integration-pc](evidence/integration-pc.json) · [integration-touch](evidence/integration-touch.json) |
| D12 | 두 기능 모두 끄고 이전 저장 재생 | 동일한 저장의 수동 피해·마력·잔흔·장판이 #79와 일치했다. 기존 시험장 A/B도 동일했다. | 통과 | [실험](evidence/play-tests.log) · [save](evidence/save.log) · [old-trials](evidence/old-trials.log) |
| D13 | 맑음·비·가뭄·한파에서 같은 조준 반복 | 맑음·비·가뭄·한파에서 불과 얼음의 예상 결과 및 실패 이유를 실제 적용 결과와 대조했다. | 통과 | [실험](evidence/play-tests.log) · [integration-pc](evidence/integration-pc.json) · [integration-touch](evidence/integration-touch.json) |
| D14 | 1배속과 0.25배속·6틱 진행으로 P1~P6 반복 | 6장면에 기본 속도·¼배속·6틱 진행을 적용해 단계·틱·비용·칸과 표시 결과를 비교했다. | 통과 | [실험](evidence/play-tests.log) · [ui-playback](evidence/ui-playback.log) |
| D15 | 마법진과 지면이 겹친 전투에서 효과 끄기 | 효과를 끈 상태에서 결과 수치와 지도 픽셀 해시가 같았다. | 통과 | [실험](evidence/play-tests.log) · [ui-playback](evidence/ui-playback.log) |

## E · 조작·저장

| ID | 입력·상황 | 실제 결과 | 판정 | 근거 |
|---|---|---|---|---|
| E01 | 대여 연계 실험 진입부터 수정 후 재실험 | 대여 수정·재실험 전후 필드와 저장 상태의 해시가 같았다. | 통과 | [편집](evidence/ui-final.log) |
| E02 | 대여 조합과 실제 주문이 불일치 | 대여가 실제 주문을 지급하지 않았다. 격리한 빈칸과 잠금 배치에서 안내가 표시됐다. | 통과 | [편집](evidence/ui-final.log) · [touch-slot-fixture](evidence/ui-final/touch-slot-fixture.jpg) |
| E03 | 조건 편집 후 저장하지 않고 닫기 | 닫기 확인에서 계속 편집과 변경 버리기 모두 동작했다. 이전 저장을 유지했다. | 통과 | [편집](evidence/ui-final.log) |
| E04 | HIT와 대안에서 LAND로 바꾸기 | HIT→젖음 변경을 취소하자 D가 유지됐다. 확인하면 D가 사라졌다. | 통과 | [편집](evidence/ui-final.log) |
| E05 | 마을에서 장착 후 저장·새로고침·이어하기 | 적용 뒤 불길과 대기 예약이 있는 상태로 새로고침했다. 설정만 돌아왔다. | 통과 | [편집](evidence/ui-final.log) · [save](evidence/save.log) · [touch-continued](evidence/ui-final/touch-continued.jpg) · [pc-continued](evidence/ui-final/pc-continued.jpg) |
| E06 | 칸의 주문·열·룬을 개별 변경 | 주문·열·룬 각각의 변경으로 연결이 비활성화됐다. | 통과 | [필드 연계](evidence/chain-field-final.log) · [연계](evidence/chain.log) |
| E07 | 손상 JSON·미지원 버전·무효 참조 | 손상 JSON·미지원 버전·무효 슬롯에서 양쪽을 끄고 저장 원문과 기존 룬을 유지했다. | 통과 | [필드 연계](evidence/chain-field-final.log) · [연계](evidence/chain.log) |
| E08 | 저장소 쓰기 실패·재조회 불일치 | 쓰기 예외와 재조회 불일치에서 오류를 돌려줬고 이전 메모리 설정을 유지했다. | 통과 | [필드 연계](evidence/chain-field-final.log) · [연계](evidence/chain.log) |
| E09 | #79→후보→#79 동일 출처 저장 왕복 | 같은 출처에서 구판·후보를 왕복해 공방·룬·성장·여정·실험일지 내용을 대조했다. | 통과 | [save](evidence/save.log) · [transfer](evidence/transfer.log) |
| E10 | 새 모험 확정 후 옛 주문과 같은 번호 재사용 | 새 모험에 같은 번호 1번이 돌아와도 이전 연계가 적용되지 않았다. | 통과 | [save](evidence/save.log) |
| E11 | 필드와 실험을 10회 왕복하며 취소·회전 | 필드와 연구실에 10회 왕복했다. 회전과 취소 뒤 예약·투사체 0, 추가 리스너 0이었다. | 통과 | [ui-roundtrip-final](evidence/ui-roundtrip-final.log) |
| E12 | PC 마우스와 키보드로 전 과정 수행 | 마우스 선택·방향키 조준·탭 이동·닫기·적용·재시도를 수행했다. | 통과 | [편집](evidence/ui-final.log) · [pc-editor](evidence/ui-final/pc-editor.json) |
| E13 | 360×780·390×844·412×915 터치 모의 | 세로 360×780·390×844·412×915에서 조작 크기와 넘침 및 하단 고정을 확인했다. | 통과 | [편집](evidence/ui-final.log) · [touch-layouts](evidence/ui-final/touch-layouts.json) · [pc-layouts](evidence/ui-final/pc-layouts.json) |
| E14 | 740×360·844×390·1280×720·1440×900 | 가로 740×360·844×390 및 PC 1280×720·1440×900에서 지도와 실행·수정·복귀를 검사했다. | 통과 | [편집](evidence/ui-final.log) · [touch-layouts](evidence/ui-final/touch-layouts.json) · [pc-layouts](evidence/ui-final/pc-layouts.json) |
| E15 | P1 다음 P2를 재시도하고 직전 비교 | 직전 P1 잔량 31과 이번 P2 잔량 32가 분리됐다. HIT와 무적중 사유가 일치했다. | 통과 | [편집](evidence/ui-final.log) · [touch-plays](evidence/ui-final/touch-plays.json) |

## R · 기존 회귀와 전달

| ID | 입력·상황 | 실제 결과 | 판정 | 근거 |
|---|---|---|---|---|
| R01 | 타입·Rust·내장 소스·기존 단위 검사 | 타입 검사·Rust 57건·WASM과 내장 스크립트·빠른 확인 단위 시험 전부 통과. | 통과 | [unit](evidence/unit.log) · [rust-check](evidence/rust-check.log) |
| R02 | 기존 룬 조합 표 92,160행 재생 | 2,304조합×40조건의 CSV 92,160행이 기준과 바이트 일치했다. | 통과 | [regression](evidence/regression.log) · [baseline](evidence/baseline.log) |
| R03 | 도전 24개 입력 재생 | 도전 24건은 성공 12건과 의도된 실패 12건으로 구분됐고 기준 JSON과 일치했다. | 통과 | [regression](evidence/regression.log) · [baseline](evidence/baseline.log) |
| R04 | 자유 실험 144개 입력 재생 | 자유 설정 144건의 결과가 기준 JSON과 일치했다. | 통과 | [regression](evidence/regression.log) · [baseline](evidence/baseline.log) |
| R05 | 경계값 10개 입력 재생 | 경계 입력 10건의 결과가 기준 JSON과 일치했다. | 통과 | [regression](evidence/regression.log) · [baseline](evidence/baseline.log) |
| R06 | 원소 반응 12쌍 양방향과 4초 만료 | 12쌍 양방향의 잔흔 소비·피해 및 만료 전후와 반응 표시를 확인했다. | 통과 | [regression](evidence/regression.log) · [실험](evidence/play-tests.log) · [old-trials](evidence/old-trials.log) · [unit](evidence/unit.log) |
| R07 | 기존 연구실과 시험장 5종 재방문 | PC·터치에서 시험장 5종을 반복하고 A/B 시각과 대여 전후 저장을 대조했다. | 통과 | [old-trials](evidence/old-trials.log) · [runes-field](evidence/runes-field.log) |
| R08 | 처음 시작·이어하기·마을 복귀·마탑·숲 보스 3회 재도전 | 첫 시작과 이어하기·마을 복귀·마탑 진입 및 퇴장을 확인했다. 숲 보스 3회 모두 처치 수 1이었다. | 통과 | [title](evidence/title.log) · [save](evidence/save.log) · [tower-pc](evidence/tower-pc.log) · [tower-touch](evidence/tower-touch.log) · [boss-1](evidence/boss-1.log) · [boss-2](evidence/boss-2.log) · [boss-3](evidence/boss-3.log) |
| R09 | 32마리와 분열 장판·48칸 조합 100회 재시작 | 32마리·분열 장판 3개·48칸·예약 1개를 만들고 100회 초기화했다. 잔존 상태와 추가 루프·리스너가 0이었다. | 통과 | [병행](evidence/perf.json) · [단독](evidence/perf-solo.json) |
| R10 | 프레임·메모리·용량 같은 장면 10회 비교 | 기준과 네 가지 설정에서 부하 병행·단독으로 예열을 제외하고 10회씩 프레임·힙·잔존 객체·HTML 크기를 기록했다. 소프트웨어 렌더링 환경. 실제 기기 FPS로 해석하지 않음. | 통과 | [병행](evidence/perf.json) · [단독](evidence/perf-solo.json) |
| R11 | 새로고침과 일시정지 10분 반복 부하 | 10분 동안 재접속과 정지를 반복했다. 시계 동결과 6틱 입력, GC 뒤 힙 및 리스너 수를 매회 기록했다. | 통과 | [soak](evidence/soak.log) |
| R12 | 모든 P 장면을 구현된 규칙과 화면에서 따로 재생 | P1~P6 순수 판정 로그와 PC·터치 실험 화면 및 필드 전후를 대조했다. | 통과 | [plays](evidence/plays.json) · [pc-plays](evidence/ui-final/pc-plays.json) · [touch-plays](evidence/ui-final/touch-plays.json) · [field-pc](evidence/field-pc.json) · [field-touch](evidence/field-touch.json) |
| R13 | 배포 요청이 있는 경우에만 독립 웹 프리뷰 확인 | 독립 Worker의 여섯 진입 경로와 빌드 해시, 음악 6개 HEAD 및 오류 응답을 검증했다. | 통과 | [preview](evidence/preview.log) |
| R14 | 개발 PR 변경 경로와 최종 근거 대조 | 개발 Draft PR의 변경 경로를 대조하고 기획 브랜치와 배포판의 리비전·해시를 재확인했다. | 통과 | [scope](evidence/scope.log) |
