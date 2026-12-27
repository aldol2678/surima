# 마법서 — 서클별 마법 158가지

알돌이 "서클별 상세마법 종류들도 포함하라해 최대한 상세하게"라고 한 목록이다(2026-12-23). 마법마다 적에게 하는 일, 지형에 하는 일, 날씨에 따라 달라지는 점, 수치, 모습과 소리, 조작, 얻는 법, 연계, 폰 대책을 적었다.

| 파일 | 담긴 것 |
| --- | --- |
| [1~3서클](PLAN_SPELLBOOK_1-3.md) | 기본 속성, 둘 섞기, 첫 전직 |
| [4~6서클](PLAN_SPELLBOOK_4-6.md) | 번개, 국지 날씨, 가르기, 두 갈래 |
| [7~9서클](PLAN_SPELLBOOK_7-9.md) | 날씨, 직업 속성 둘, 대마법 |
| [plan-data/spells.json](plan-data/spells.json) | 같은 내용의 데이터. 이름 아래의 `s001` 같은 번호로 찾는다. 필드의 뜻은 [PLAN_DATA.md](PLAN_DATA.md). 기획용이고 게임은 읽지 않는다 |

**속성 구성, 서클, 직업과 갈래의 이름은 [제안]**(알돌이 보고 기획에 보내라고 한 것)이고, **마법 하나하나의 이름, 효과, 수치는 이 문서에서 새로 채운 [보충]** 이다. 알돌은 하나하나 보지는 않았고, **이대로 시작해 단계마다 해 보며 고치기로 했다**([38번](PLAN_DECISIONS.md#2026-12-24에-정해진-것)). 마음에 안 드는 것은 이름만 말해 주면 된다.

## 몇 가지인가

| 서클 | 기본 | 조합 | 아이템 | 직업과 갈래 | 날씨 | 원소의 길 | 합 |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 10 | — | — | — | — | — | 10 |
| 2 | 7 | 6 | — | — | — | — | 13 |
| 3 | — | 3 | — | 15 | — | — | 18 |
| 4 | 3 | 8 | 12 | 5 | — | — | 28 |
| 5 | 3 | 18 | — | 5 | — | — | 26 |
| 6 | 1 | 2 | — | 20 | — | 2 | 25 |
| 7 | — | — | — | 10 | 5 | 1 | 16 |
| 8 | — | — | — | 10 | — | 1 | 11 |
| 9 | — | — | — | 10 | — | 1 | 11 |
| **합** | **24** | **37** | **12** | **75** | **5** | **5** | **158** |

- **장비 주문 12개는 보류**한다. 플레이 대상 146종 중 일반 갈래는 공통 61종, 날씨 5종, 직업과 갈래 각 5종으로 최대 76종을 쓴다. 원소의 길은 최대 71종이다.
- 158가지 중 **86가지는 직접 피해가 없다.** 땅을 바꾸거나, 무너뜨리거나, 적을 옮기는 마법이다. 직접 쏘는 것보다 지형을 쓰는 쪽이 중심이라는 뜻이다.
- 속성 41가지와 이미 있던 섞임 셋이 모두 나온다. 갈래 열 개와 원소의 길은 저마다 6서클 둘, 7·8·9서클 하나씩을 갖는다. 데이터를 검사해 확인했다.

## 규칙으로 생기는 마법과 이름 붙인 마법

공방의 조합은 [9천만 가지](PLAN_ELEMENTS.md#조합은-몇-가지인가)가 넘는다. 이것을 하나씩 만들지 않는다. **158가지는 그 바다의 이정표다.**

| 갈래 | 무엇인가 | 공방에서 고칠 수 있는 것 |
| --- | --- | --- |
| **규칙 마법** | 속성, 형태, 재료, 벼리기의 규칙이 저절로 만든다. 이름은 만든 사람이 붙인다 | 전부 |
| **대표 조합** (60가지) | 규칙이 만드는 조합 가운데 잘 어울리는 것에 이름과 소리, 연출을 더한 것. 기본, 조합, 아이템 속성에 형태가 탄, 칼날, 회오리, 솟음, 벽, 비인 마법이다 | 전부. 고치면 내 마법이 된다 |
| **설계 마법** (87가지) | 규칙만으로는 안 되는 것. 직업, 갈래, 날씨 마법과, 하나를 가리켜 거는 `짚기`, 나에게 쓰는 `몸`이다. 자리 바꾸기나 분신이 여기 든다 | 재료 한 자리와 벼리기만 |
| **대마법** (11가지) | 9서클에 하나씩 | 벼리기의 겉모습만 |

셋은 이렇게 이어진다.

1. **대표 조합은 공방의 첫 책장이다.** 처음 하는 사람은 책장에서 꺼내 바로 쓰고, 익숙해지면 뜯어고친다.
2. **내가 만든 조합이 대표 조합과 같으면 책장에 그 이름이 켜진다.** 우연히 찾는 기쁨을 준다. 아니면 내가 이름을 붙인다.
3. **같은 규칙을 쓴다.** 이름 붙인 마법도 젖음, 온도, 무게 같은 [성질 일곱](PLAN_ELEMENTS.md#반응은-성질-일곱으로-정한다)만 바꾼다. 그래서 내가 만든 마법과 저절로 이어진다.
4. **찾아낸 마법은 코드로 나눈다.** 지금 있는 내보내기 코드(PR #9)를 마법 하나짜리로 짧게 만든다.

속성마다 대표 조합의 재료 자리까지는 아직 정하지 않았다. 공방에서 쏴 보며 채운다.

## 읽는 법

- **직접 피해**는 마력 1에 강 6, 중 4, 약 2로 셈한 값이다(제안). 불꽃탄이 지금 마력 10에 60이라 강 6을 기준으로 삼았다.
- **무너뜨린 것의 피해는 표에 없다.** 떨어진 높이와 무게로 셈하기 때문이다([깔림](PLAN_INVASION.md#깔림)). 목표는 같은 마력을 직접 쏘는 데 썼을 때의 **1.5~2.5배**다.
- **마법으로 건물이 더 잘 부서지는 스탯은 없다.** 대신 이 목록의 마법들이 약하게, 무겁게, 기울게 만든다.
- 마력은 100에서 시작한다. 들판에서 싸울 때 초당 4가 찬다(현재, PR #12). 재사용 시간은 지금 게임에 없고 모두 제안이다.
- 여러 번 맞는 마법(회오리, 비, 솟음 일부)의 직접 피해는 한 번 맞을 때의 값이 아니라 **끝까지 맞았을 때의 합**으로 맞춘다. 불폭풍의 24만 지금 코드의 한 번 값이다.
- **폰**은 알돌의 폰(30fps 고정) 기준의 예상이다. 재 본 값이 아니다. 가벼움 62, 보통 80, 무거움 16가지다.
- 재사용 시간이 없는 마법도 쏜 뒤 0.35초는 쉰다(현재).

## 조작 일곱 가지

마법마다 새 조작을 배우지 않는다. 158가지가 아래 일곱 가지를 나눠 쓴다. 단추를 고르면 조준 모양이 바뀌어 어떤 조작인지 알 수 있다.

| 조작 | 폰 | PC |
| --- | --- | --- |
| **겨눠 쏘기** | 시전 단추를 누른 채 끌어 겨누고, 떼면 나간다 | 왼쪽 단추를 누르는 동안 모으고, 떼면 나간다 |
| **자리 잡기** | 시전 단추를 누른 채 끌면 바닥의 원이 움직인다. 떼면 그 자리에 쓴다 | 조준점이 닿은 땅에 원이 뜬다. 휠로 거리를 바꾸고 눌렀다 뗀다 |
| **선 긋기** | 화면에 손가락으로 긋는다. 긋는 동안 시간이 느려진다 | 왼쪽 단추를 누른 채 긋는다 |
| **짚기** | 쓸 수 있는 대상이 빛난다. 하나를 톡 친다. 시전 단추만 누르면 가장 가까운 것에 쓴다 | 조준점을 대고 누른다 |
| **두 번 짚기** | 첫 대상을 톡, 둘째 대상을 톡 | 차례로 누른다. 오른쪽 단추로 취소 |
| **바로 쓰기** | 마법 단추를 누르면 곧장 나간다 | 숫자 키를 누르면 곧장 나간다 |
| **다시 누르기** | 한 번 누르면 준비되고, 다시 누를 때마다 나간다 | 같음 |

손가락을 단추 밖으로 크게 끌면 취소된다. 세로와 가로 화면에서 같은 손가락을 쓴다. 단추 자리는 [PLAN_ACTION.md](PLAN_ACTION.md#단추와-화면)에 있다.

## 속성으로 찾기

숫자는 서클이다.

| 속성 | 마법 |
| --- | --- |
| 불 | [불꽃탄](PLAN_SPELLBOOK_1-3.md#불꽃탄) 1, [불씨 심기](PLAN_SPELLBOOK_1-3.md#불씨-심기) 1, [대폭발](PLAN_SPELLBOOK_1-3.md#대폭발) 2, [가뭄 부르기](PLAN_SPELLBOOK_7-9.md#가뭄-부르기) 7 |
| 물 | [물보라](PLAN_SPELLBOOK_1-3.md#물보라) 1, [물길 내기](PLAN_SPELLBOOK_1-3.md#물길-내기) 1, [해일](PLAN_SPELLBOOK_1-3.md#해일) 2, [진흙 늪](PLAN_SPELLBOOK_1-3.md#진흙-늪) 2, [비 부르기](PLAN_SPELLBOOK_7-9.md#비-부르기) 7 |
| 바람 | [바람칼](PLAN_SPELLBOOK_1-3.md#바람칼) 1, [등 떠밀기](PLAN_SPELLBOOK_1-3.md#등-떠밀기) 1, [태풍눈](PLAN_SPELLBOOK_1-3.md#태풍눈) 2, [눈보라](PLAN_SPELLBOOK_4-6.md#눈보라) 5, [가르기](PLAN_SPELLBOOK_4-6.md#가르기) 6, [강풍 부르기](PLAN_SPELLBOOK_7-9.md#강풍-부르기) 7 |
| 흙 | [바위 던지기](PLAN_SPELLBOOK_1-3.md#바위-던지기) 1, [돌기둥 세우기](PLAN_SPELLBOOK_1-3.md#돌기둥-세우기) 1, [대지 장벽](PLAN_SPELLBOOK_1-3.md#대지-장벽) 2, [산사태](PLAN_SPELLBOOK_4-6.md#산사태) 5 |
| 번개 | [번개 화살](PLAN_SPELLBOOK_4-6.md#번개-화살) 4, [정전기 붙이기](PLAN_SPELLBOOK_4-6.md#정전기-붙이기) 4, [낙뢰](PLAN_SPELLBOOK_4-6.md#낙뢰) 5, [언 벼락](PLAN_SPELLBOOK_4-6.md#언-벼락) 4 |
| 얼음 | [얼음 송곳](PLAN_SPELLBOOK_1-3.md#얼음-송곳) 1, [살얼음 깔기](PLAN_SPELLBOOK_1-3.md#살얼음-깔기) 1, [얼음벽](PLAN_SPELLBOOK_1-3.md#얼음벽) 2, [서리 균열](PLAN_SPELLBOOK_1-3.md#서리-균열) 2, [한파 부르기](PLAN_SPELLBOOK_7-9.md#한파-부르기) 7 |
| 식물 | [덩굴 묶기](PLAN_SPELLBOOK_1-3.md#덩굴-묶기) 2, [덩굴 다리](PLAN_SPELLBOOK_1-3.md#덩굴-다리) 3 |
| 모래 | [모래폭풍](PLAN_SPELLBOOK_4-6.md#모래폭풍) 5, [발밑 모래굴](PLAN_SPELLBOOK_1-3.md#발밑-모래굴) 3, [모래시계](PLAN_SPELLBOOK_4-6.md#모래시계) 5 |
| 금속 | [쇳물 붓기](PLAN_SPELLBOOK_4-6.md#쇳물-붓기) 5, [녹슨 못비](PLAN_SPELLBOOK_4-6.md#녹슨-못비) 5, [맷집 갑옷](PLAN_SPELLBOOK_4-6.md#맷집-갑옷) 6 |
| 독 | [독안개](PLAN_SPELLBOOK_4-6.md#독안개) 5, [독가시](PLAN_SPELLBOOK_4-6.md#독가시) 5 |
| 유리 | [유리 빚기](PLAN_SPELLBOOK_4-6.md#유리-빚기) 5, [파편 비](PLAN_SPELLBOOK_4-6.md#파편-비) 5 |
| 수정 | [수정 꽃](PLAN_SPELLBOOK_1-3.md#수정-꽃) 2, [무지개 가르개](PLAN_SPELLBOOK_1-3.md#무지개-가르개) 3 |
| 거품 | [거품 띄우기](PLAN_SPELLBOOK_4-6.md#거품-띄우기) 4, [거품 다리](PLAN_SPELLBOOK_4-6.md#거품-다리) 4 |
| 점액 | [끈끈이](PLAN_SPELLBOOK_4-6.md#끈끈이) 5, [되튀는 덩이](PLAN_SPELLBOOK_4-6.md#되튀는-덩이) 5 |
| 소금 | [소금 원](PLAN_SPELLBOOK_4-6.md#소금-원) 5, [말려 부수기](PLAN_SPELLBOOK_4-6.md#말려-부수기) 5 |
| 소리 | [울림](PLAN_SPELLBOOK_4-6.md#울림) 4, [메아리 더듬기](PLAN_SPELLBOOK_4-6.md#메아리-더듬기) 4 |
| 자력 | [자석 돌](PLAN_SPELLBOOK_4-6.md#자석-돌) 4, [밀고 당기기](PLAN_SPELLBOOK_4-6.md#밀고-당기기) 4 |
| 압력 | [눌러 터뜨리기](PLAN_SPELLBOOK_1-3.md#눌러-터뜨리기) 2, [공기 대포](PLAN_SPELLBOOK_4-6.md#공기-대포) 4 |
| 빛 | [눈부신 창](PLAN_SPELLBOOK_4-6.md#눈부신-창) 4, [고리 불꽃](PLAN_SPELLBOOK_4-6.md#고리-불꽃) 6, [하늘 잠재우기](PLAN_SPELLBOOK_7-9.md#하늘-잠재우기) 7 |
| 구름 | [먹구름 띄우기](PLAN_SPELLBOOK_4-6.md#먹구름-띄우기) 5, [소나기](PLAN_SPELLBOOK_4-6.md#소나기) 5, [안개 옷](PLAN_SPELLBOOK_4-6.md#안개-옷) 5, [안개 바다](PLAN_SPELLBOOK_4-6.md#안개-바다) 5, [뇌운](PLAN_SPELLBOOK_4-6.md#뇌운) 5 |
| 증기 | [증기 폭발](PLAN_SPELLBOOK_1-3.md#증기-폭발) 2 |
| 불바람 | [불폭풍](PLAN_SPELLBOOK_1-3.md#불폭풍) 2 |
| 용암 | [용암 분출](PLAN_SPELLBOOK_1-3.md#용암-분출) 2, [끓는 땅](PLAN_SPELLBOOK_4-6.md#끓는-땅) 5 |
| 실 | [꿰매기](PLAN_SPELLBOOK_4-6.md#꿰매기) 4, [당김줄](PLAN_SPELLBOOK_4-6.md#당김줄) 4 |
| 종이 | [종이새 떼](PLAN_SPELLBOOK_4-6.md#종이새-떼) 4, [접은 성벽](PLAN_SPELLBOOK_4-6.md#접은-성벽) 4 |
| 회전 | [맷돌 돌리기](PLAN_SPELLBOOK_4-6.md#맷돌-돌리기) 4, [되돌이 원반](PLAN_SPELLBOOK_4-6.md#되돌이-원반) 4 |
| 탄성 | [튀는 바닥](PLAN_SPELLBOOK_4-6.md#튀는-바닥) 4, [튕겨 내기](PLAN_SPELLBOOK_4-6.md#튕겨-내기) 4 |
| 마찰 | [미끄럼 길](PLAN_SPELLBOOK_4-6.md#미끄럼-길) 4, [꽉 붙들기](PLAN_SPELLBOOK_4-6.md#꽉-붙들기) 4 |
| 거울 | [되비추기](PLAN_SPELLBOOK_4-6.md#되비추기) 4, [거울 기둥](PLAN_SPELLBOOK_4-6.md#거울-기둥) 4 |
| 중력 | [무게 얹기](PLAN_SPELLBOOK_1-3.md#무게-얹기) 3, [뜬돌](PLAN_SPELLBOOK_1-3.md#뜬돌) 3, [발목 추](PLAN_SPELLBOOK_1-3.md#발목-추) 3, [기울이기](PLAN_SPELLBOOK_4-6.md#기울이기) 4, [내리누르기](PLAN_SPELLBOOK_4-6.md#내리누르기) 5, [떨어지는 산](PLAN_SPELLBOOK_7-9.md#떨어지는-산) 8, [달이 당기는 바다](PLAN_SPELLBOOK_7-9.md#달이-당기는-바다) 8 |
| 별 | [별똥 하나](PLAN_SPELLBOOK_4-6.md#별똥-하나) 6, [별자리 긋기](PLAN_SPELLBOOK_4-6.md#별자리-긋기) 6, [별비](PLAN_SPELLBOOK_7-9.md#별비) 7, [떨어지는 산](PLAN_SPELLBOOK_7-9.md#떨어지는-산) 8, [마지막 유성](PLAN_SPELLBOOK_7-9.md#마지막-유성) 9 |
| 달 | [밀물](PLAN_SPELLBOOK_4-6.md#밀물) 6, [썰물](PLAN_SPELLBOOK_4-6.md#썰물) 6, [달빛 물때](PLAN_SPELLBOOK_7-9.md#달빛-물때) 7, [달이 당기는 바다](PLAN_SPELLBOOK_7-9.md#달이-당기는-바다) 8, [만월의 바다](PLAN_SPELLBOOK_7-9.md#만월의-바다) 9 |
| 시간 | [늦춤 방울](PLAN_SPELLBOOK_1-3.md#늦춤-방울) 3, [한 박자 더](PLAN_SPELLBOOK_1-3.md#한-박자-더) 3, [낡게 하기](PLAN_SPELLBOOK_1-3.md#낡게-하기) 3, [되짚는 손](PLAN_SPELLBOOK_4-6.md#되짚는-손) 4, [다가올 자국](PLAN_SPELLBOOK_4-6.md#다가올-자국) 5, [무너진 날의 되풀이](PLAN_SPELLBOOK_7-9.md#무너진-날의-되풀이) 8, [운때](PLAN_SPELLBOOK_7-9.md#운때) 8 |
| 기억 | [되세우기](PLAN_SPELLBOOK_4-6.md#되세우기) 6, [몸의 기억](PLAN_SPELLBOOK_4-6.md#몸의-기억) 6, [어제의 날씨](PLAN_SPELLBOOK_7-9.md#어제의-날씨) 7, [무너진 날의 되풀이](PLAN_SPELLBOOK_7-9.md#무너진-날의-되풀이) 8, [영원의 하루](PLAN_SPELLBOOK_7-9.md#영원의-하루) 9 |
| 운 | [주사위 세 개](PLAN_SPELLBOOK_4-6.md#주사위-세-개) 6, [뒤집힌 패](PLAN_SPELLBOOK_4-6.md#뒤집힌-패) 6, [하늘에 걸기](PLAN_SPELLBOOK_7-9.md#하늘에-걸기) 7, [운때](PLAN_SPELLBOOK_7-9.md#운때) 8, [단 한 번](PLAN_SPELLBOOK_7-9.md#단-한-번) 9 |
| 공간 | [맞닿은 문](PLAN_SPELLBOOK_1-3.md#맞닿은-문) 3, [자리 바꾸기](PLAN_SPELLBOOK_1-3.md#자리-바꾸기) 3, [빈칸 오리기](PLAN_SPELLBOOK_1-3.md#빈칸-오리기) 3, [주머니](PLAN_SPELLBOOK_4-6.md#주머니) 4, [접힌 길](PLAN_SPELLBOOK_4-6.md#접힌-길) 5, [나의 방](PLAN_SPELLBOOK_7-9.md#나의-방) 8, [손바닥 위의 산](PLAN_SPELLBOOK_7-9.md#손바닥-위의-산) 8 |
| 복제 | [둘이 되기](PLAN_SPELLBOOK_4-6.md#둘이-되기) 6, [기둥 겹치기](PLAN_SPELLBOOK_4-6.md#기둥-겹치기) 6, [두 하늘](PLAN_SPELLBOOK_7-9.md#두-하늘) 7, [나의 방](PLAN_SPELLBOOK_7-9.md#나의-방) 8, [만 개의 나](PLAN_SPELLBOOK_7-9.md#만-개의-나) 9 |
| 크기 | [집채만 하게](PLAN_SPELLBOOK_4-6.md#집채만-하게) 6, [콩알만 하게](PLAN_SPELLBOOK_4-6.md#콩알만-하게) 6, [거인의 우산](PLAN_SPELLBOOK_7-9.md#거인의-우산) 7, [손바닥 위의 산](PLAN_SPELLBOOK_7-9.md#손바닥-위의-산) 8, [거신의 걸음](PLAN_SPELLBOOK_7-9.md#거신의-걸음) 9 |
| 그림자 | [그림자 못](PLAN_SPELLBOOK_1-3.md#그림자-못) 3, [그늘 건너기](PLAN_SPELLBOOK_1-3.md#그늘-건너기) 3, [그림자 휘두르기](PLAN_SPELLBOOK_1-3.md#그림자-휘두르기) 3, [밤 내리기](PLAN_SPELLBOOK_4-6.md#밤-내리기) 4, [그림자 빌리기](PLAN_SPELLBOOK_4-6.md#그림자-빌리기) 5, [베개 밑의 그림자](PLAN_SPELLBOOK_7-9.md#베개-밑의-그림자) 8, [빛 없는 골짜기](PLAN_SPELLBOOK_7-9.md#빛-없는-골짜기) 8 |
| 꿈 | [거짓 발밑](PLAN_SPELLBOOK_4-6.md#거짓-발밑) 6, [서로의 꿈](PLAN_SPELLBOOK_4-6.md#서로의-꿈) 6, [꿈속의 날씨](PLAN_SPELLBOOK_7-9.md#꿈속의-날씨) 7, [베개 밑의 그림자](PLAN_SPELLBOOK_7-9.md#베개-밑의-그림자) 8, [모두의 꿈](PLAN_SPELLBOOK_7-9.md#모두의-꿈) 9 |
| 어둠 | [지우개](PLAN_SPELLBOOK_4-6.md#지우개) 6, [먹는 어둠](PLAN_SPELLBOOK_4-6.md#먹는-어둠) 6, [해 삼키기](PLAN_SPELLBOOK_7-9.md#해-삼키기) 7, [빛 없는 골짜기](PLAN_SPELLBOOK_7-9.md#빛-없는-골짜기) 8, [바닥 없는 밤](PLAN_SPELLBOOK_7-9.md#바닥-없는-밤) 9 |
| 이름 | [이름 부르기](PLAN_SPELLBOOK_1-3.md#이름-부르기) 3, [무너져라](PLAN_SPELLBOOK_1-3.md#무너져라) 3, [멈춰라](PLAN_SPELLBOOK_1-3.md#멈춰라) 3, [너는 돌이다](PLAN_SPELLBOOK_4-6.md#너는-돌이다) 4, [거꾸로 말하기](PLAN_SPELLBOOK_4-6.md#거꾸로-말하기) 5, [이름을 받은 것](PLAN_SPELLBOOK_7-9.md#이름을-받은-것) 8, [글이 된 그림](PLAN_SPELLBOOK_7-9.md#글이-된-그림) 8 |
| 생명 | [일어나라](PLAN_SPELLBOOK_4-6.md#일어나라) 6, [숨 불어넣기](PLAN_SPELLBOOK_4-6.md#숨-불어넣기) 6, [철 바꾸기](PLAN_SPELLBOOK_7-9.md#철-바꾸기) 7, [이름을 받은 것](PLAN_SPELLBOOK_7-9.md#이름을-받은-것) 8, [첫째 날](PLAN_SPELLBOOK_7-9.md#첫째-날) 9 |
| 먹물 | [그린 다리](PLAN_SPELLBOOK_4-6.md#그린-다리) 6, [그린 짐승](PLAN_SPELLBOOK_4-6.md#그린-짐승) 6, [하늘에 쓰기](PLAN_SPELLBOOK_7-9.md#하늘에-쓰기) 7, [글이 된 그림](PLAN_SPELLBOOK_7-9.md#글이-된-그림) 8, [하늘에 닿는 두루마리](PLAN_SPELLBOOK_7-9.md#하늘에-닿는-두루마리) 9 |
| 기본 여섯을 함께 | [여섯 고리](PLAN_SPELLBOOK_4-6.md#여섯-고리) 6, [근원 되돌리기](PLAN_SPELLBOOK_4-6.md#근원-되돌리기) 6, [여섯 하늘](PLAN_SPELLBOOK_7-9.md#여섯-하늘) 7, [겹고리](PLAN_SPELLBOOK_7-9.md#겹고리) 8, [처음의 여섯](PLAN_SPELLBOOK_7-9.md#처음의-여섯) 9 |

## 직업으로 찾기

| 직업 → 갈래 | 3~5서클 | 6서클 | 7서클 | 8서클 | 9서클 |
| --- | --- | --- | --- | --- | --- |
| 중력술사 → **낙성술사** | [무게 얹기](PLAN_SPELLBOOK_1-3.md#무게-얹기), [뜬돌](PLAN_SPELLBOOK_1-3.md#뜬돌), [발목 추](PLAN_SPELLBOOK_1-3.md#발목-추), [기울이기](PLAN_SPELLBOOK_4-6.md#기울이기), [내리누르기](PLAN_SPELLBOOK_4-6.md#내리누르기) | [별똥 하나](PLAN_SPELLBOOK_4-6.md#별똥-하나), [별자리 긋기](PLAN_SPELLBOOK_4-6.md#별자리-긋기) | [별비](PLAN_SPELLBOOK_7-9.md#별비) | [떨어지는 산](PLAN_SPELLBOOK_7-9.md#떨어지는-산) | [마지막 유성](PLAN_SPELLBOOK_7-9.md#마지막-유성) |
| 중력술사 → **조수술사** | [무게 얹기](PLAN_SPELLBOOK_1-3.md#무게-얹기), [뜬돌](PLAN_SPELLBOOK_1-3.md#뜬돌), [발목 추](PLAN_SPELLBOOK_1-3.md#발목-추), [기울이기](PLAN_SPELLBOOK_4-6.md#기울이기), [내리누르기](PLAN_SPELLBOOK_4-6.md#내리누르기) | [밀물](PLAN_SPELLBOOK_4-6.md#밀물), [썰물](PLAN_SPELLBOOK_4-6.md#썰물) | [달빛 물때](PLAN_SPELLBOOK_7-9.md#달빛-물때) | [달이 당기는 바다](PLAN_SPELLBOOK_7-9.md#달이-당기는-바다) | [만월의 바다](PLAN_SPELLBOOK_7-9.md#만월의-바다) |
| 시간술사 → **회귀술사** | [늦춤 방울](PLAN_SPELLBOOK_1-3.md#늦춤-방울), [한 박자 더](PLAN_SPELLBOOK_1-3.md#한-박자-더), [낡게 하기](PLAN_SPELLBOOK_1-3.md#낡게-하기), [되짚는 손](PLAN_SPELLBOOK_4-6.md#되짚는-손), [다가올 자국](PLAN_SPELLBOOK_4-6.md#다가올-자국) | [되세우기](PLAN_SPELLBOOK_4-6.md#되세우기), [몸의 기억](PLAN_SPELLBOOK_4-6.md#몸의-기억) | [어제의 날씨](PLAN_SPELLBOOK_7-9.md#어제의-날씨) | [무너진 날의 되풀이](PLAN_SPELLBOOK_7-9.md#무너진-날의-되풀이) | [영원의 하루](PLAN_SPELLBOOK_7-9.md#영원의-하루) |
| 시간술사 → **운명술사** | [늦춤 방울](PLAN_SPELLBOOK_1-3.md#늦춤-방울), [한 박자 더](PLAN_SPELLBOOK_1-3.md#한-박자-더), [낡게 하기](PLAN_SPELLBOOK_1-3.md#낡게-하기), [되짚는 손](PLAN_SPELLBOOK_4-6.md#되짚는-손), [다가올 자국](PLAN_SPELLBOOK_4-6.md#다가올-자국) | [주사위 세 개](PLAN_SPELLBOOK_4-6.md#주사위-세-개), [뒤집힌 패](PLAN_SPELLBOOK_4-6.md#뒤집힌-패) | [하늘에 걸기](PLAN_SPELLBOOK_7-9.md#하늘에-걸기) | [운때](PLAN_SPELLBOOK_7-9.md#운때) | [단 한 번](PLAN_SPELLBOOK_7-9.md#단-한-번) |
| 공간술사 → **분신술사** | [맞닿은 문](PLAN_SPELLBOOK_1-3.md#맞닿은-문), [자리 바꾸기](PLAN_SPELLBOOK_1-3.md#자리-바꾸기), [빈칸 오리기](PLAN_SPELLBOOK_1-3.md#빈칸-오리기), [주머니](PLAN_SPELLBOOK_4-6.md#주머니), [접힌 길](PLAN_SPELLBOOK_4-6.md#접힌-길) | [둘이 되기](PLAN_SPELLBOOK_4-6.md#둘이-되기), [기둥 겹치기](PLAN_SPELLBOOK_4-6.md#기둥-겹치기) | [두 하늘](PLAN_SPELLBOOK_7-9.md#두-하늘) | [나의 방](PLAN_SPELLBOOK_7-9.md#나의-방) | [만 개의 나](PLAN_SPELLBOOK_7-9.md#만-개의-나) |
| 공간술사 → **거인술사** | [맞닿은 문](PLAN_SPELLBOOK_1-3.md#맞닿은-문), [자리 바꾸기](PLAN_SPELLBOOK_1-3.md#자리-바꾸기), [빈칸 오리기](PLAN_SPELLBOOK_1-3.md#빈칸-오리기), [주머니](PLAN_SPELLBOOK_4-6.md#주머니), [접힌 길](PLAN_SPELLBOOK_4-6.md#접힌-길) | [집채만 하게](PLAN_SPELLBOOK_4-6.md#집채만-하게), [콩알만 하게](PLAN_SPELLBOOK_4-6.md#콩알만-하게) | [거인의 우산](PLAN_SPELLBOOK_7-9.md#거인의-우산) | [손바닥 위의 산](PLAN_SPELLBOOK_7-9.md#손바닥-위의-산) | [거신의 걸음](PLAN_SPELLBOOK_7-9.md#거신의-걸음) |
| 그림자술사 → **몽환술사** | [그림자 못](PLAN_SPELLBOOK_1-3.md#그림자-못), [그늘 건너기](PLAN_SPELLBOOK_1-3.md#그늘-건너기), [그림자 휘두르기](PLAN_SPELLBOOK_1-3.md#그림자-휘두르기), [밤 내리기](PLAN_SPELLBOOK_4-6.md#밤-내리기), [그림자 빌리기](PLAN_SPELLBOOK_4-6.md#그림자-빌리기) | [거짓 발밑](PLAN_SPELLBOOK_4-6.md#거짓-발밑), [서로의 꿈](PLAN_SPELLBOOK_4-6.md#서로의-꿈) | [꿈속의 날씨](PLAN_SPELLBOOK_7-9.md#꿈속의-날씨) | [베개 밑의 그림자](PLAN_SPELLBOOK_7-9.md#베개-밑의-그림자) | [모두의 꿈](PLAN_SPELLBOOK_7-9.md#모두의-꿈) |
| 그림자술사 → **심연술사** | [그림자 못](PLAN_SPELLBOOK_1-3.md#그림자-못), [그늘 건너기](PLAN_SPELLBOOK_1-3.md#그늘-건너기), [그림자 휘두르기](PLAN_SPELLBOOK_1-3.md#그림자-휘두르기), [밤 내리기](PLAN_SPELLBOOK_4-6.md#밤-내리기), [그림자 빌리기](PLAN_SPELLBOOK_4-6.md#그림자-빌리기) | [지우개](PLAN_SPELLBOOK_4-6.md#지우개), [먹는 어둠](PLAN_SPELLBOOK_4-6.md#먹는-어둠) | [해 삼키기](PLAN_SPELLBOOK_7-9.md#해-삼키기) | [빛 없는 골짜기](PLAN_SPELLBOOK_7-9.md#빛-없는-골짜기) | [바닥 없는 밤](PLAN_SPELLBOOK_7-9.md#바닥-없는-밤) |
| 언령술사 → **창생술사** | [이름 부르기](PLAN_SPELLBOOK_1-3.md#이름-부르기), [무너져라](PLAN_SPELLBOOK_1-3.md#무너져라), [멈춰라](PLAN_SPELLBOOK_1-3.md#멈춰라), [너는 돌이다](PLAN_SPELLBOOK_4-6.md#너는-돌이다), [거꾸로 말하기](PLAN_SPELLBOOK_4-6.md#거꾸로-말하기) | [일어나라](PLAN_SPELLBOOK_4-6.md#일어나라), [숨 불어넣기](PLAN_SPELLBOOK_4-6.md#숨-불어넣기) | [철 바꾸기](PLAN_SPELLBOOK_7-9.md#철-바꾸기) | [이름을 받은 것](PLAN_SPELLBOOK_7-9.md#이름을-받은-것) | [첫째 날](PLAN_SPELLBOOK_7-9.md#첫째-날) |
| 언령술사 → **서화술사** | [이름 부르기](PLAN_SPELLBOOK_1-3.md#이름-부르기), [무너져라](PLAN_SPELLBOOK_1-3.md#무너져라), [멈춰라](PLAN_SPELLBOOK_1-3.md#멈춰라), [너는 돌이다](PLAN_SPELLBOOK_4-6.md#너는-돌이다), [거꾸로 말하기](PLAN_SPELLBOOK_4-6.md#거꾸로-말하기) | [그린 다리](PLAN_SPELLBOOK_4-6.md#그린-다리), [그린 짐승](PLAN_SPELLBOOK_4-6.md#그린-짐승) | [하늘에 쓰기](PLAN_SPELLBOOK_7-9.md#하늘에-쓰기) | [글이 된 그림](PLAN_SPELLBOOK_7-9.md#글이-된-그림) | [하늘에 닿는 두루마리](PLAN_SPELLBOOK_7-9.md#하늘에-닿는-두루마리) |
| 숨은 전직 → **원소의 길** | 직업 마법 없이 | [여섯 고리](PLAN_SPELLBOOK_4-6.md#여섯-고리), [근원 되돌리기](PLAN_SPELLBOOK_4-6.md#근원-되돌리기) | [여섯 하늘](PLAN_SPELLBOOK_7-9.md#여섯-하늘) | [겹고리](PLAN_SPELLBOOK_7-9.md#겹고리) | [처음의 여섯](PLAN_SPELLBOOK_7-9.md#처음의-여섯) |

갈래의 이름과 9서클의 이름은 [PLAN_CLASSES.md](PLAN_CLASSES.md#직업과-갈래)에 있다.

## 폰에서 무거운 마법

[기울이기](PLAN_SPELLBOOK_4-6.md#기울이기), [산사태](PLAN_SPELLBOOK_4-6.md#산사태), [되세우기](PLAN_SPELLBOOK_4-6.md#되세우기), [기둥 겹치기](PLAN_SPELLBOOK_4-6.md#기둥-겹치기), [일어나라](PLAN_SPELLBOOK_4-6.md#일어나라), [무너진 날의 되풀이](PLAN_SPELLBOOK_7-9.md#무너진-날의-되풀이), [나의 방](PLAN_SPELLBOOK_7-9.md#나의-방), [이름을 받은 것](PLAN_SPELLBOOK_7-9.md#이름을-받은-것), [마지막 유성](PLAN_SPELLBOOK_7-9.md#마지막-유성), [만월의 바다](PLAN_SPELLBOOK_7-9.md#만월의-바다), [영원의 하루](PLAN_SPELLBOOK_7-9.md#영원의-하루), [만 개의 나](PLAN_SPELLBOOK_7-9.md#만-개의-나), [바닥 없는 밤](PLAN_SPELLBOOK_7-9.md#바닥-없는-밤), [첫째 날](PLAN_SPELLBOOK_7-9.md#첫째-날), [하늘에 닿는 두루마리](PLAN_SPELLBOOK_7-9.md#하늘에-닿는-두루마리), [처음의 여섯](PLAN_SPELLBOOK_7-9.md#처음의-여섯).

무거운 것은 대부분 **무너진 것을 다시 세우거나, 늘리거나, 한꺼번에 움직이는** 마법이다. 세 가지 방법으로 막는다.

1. **물리를 여러 번 셈하지 않는다.** 한 번 무너진 움직임을 적어 두었다가 다시 튼다.
2. **한 번에 새로 움직이는 조각은 60개까지.** 넘는 것은 금만 가고 다음 충격에 무너진다. 마법이 약해지지 않고 순서가 나뉜다.
3. **그래도 30fps를 못 지키면 그 마법은 내지 않는다.** 다른 연출로 다시 설계한다.

물리의 충돌 비용은 PR #11에서 크게 줄었다(441개가 모두 움직일 때 9.82 → 0.392 ms, 클라우드 측정). 폰에서는 아직 재지 않았다. 폰 값이 나오면 60개 상한을 다시 정한다.
