"""장비 기획 수치 검사. --refresh는 부록과 도감에 포함된 데이터만 갱신한다."""
import argparse
import json
import math
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BP = 10_000


def load(key):
    return json.loads((ROOT / 'plan-data' / (key + '.json')).read_text(encoding='utf8'))


data = load('equipment')
stats = {a['key']: a for a in load('circles')['attributes']}
grades, forge = data['grades'], data['forge']
ordinary, bosses, shop = data['ordinary'], data['boss'], data['economy']
effects = data['passive']['effects']
items = {i['id']: i for i in data['items']}
spells = load('spells')['spells']
magic = {g['id']: g for g in load('elements')['gear']}
sprite = ROOT / 'img/equipment-icons.svg'


def check(condition, message):
    if not condition:
        raise ValueError(message)


def family(key):
    return {item['id'] for item in items.values() if item['family'] == key}


def spell_pair(key):
    return sorted((s for s in spells if s['access'] == 'item' and s['elements'] == [magic[key]['element']]), key=lambda s: s['id'])


def effect(item):
    return effects[item['id'] if item['family'] == 'relic' else item['slot']]


def stat(key, q):
    a = stats[key]
    return f"{a['step'] * q / 4:g}{a['unit']}"


def pct(p):
    return f'{100*p:.4f}'.rstrip('0').rstrip('.') + '%'


def verify():
    check(len(data['items']) == len(items) == 39 and len(stats) == 24, '장비·스탯 수')
    check(Counter(i['family'] for i in items.values()) == {'standard': 24, 'magic': 6, 'relic': 9}, '분류')
    check(set(magic) == family('magic') and sum(s['access'] == 'item' for s in spells) == 12, '깃든 장비')
    for k in magic:
        pair = spell_pair(k)
        check(magic[k]['name'] == items[k]['name'] and len(pair) == 2 and
              all(s['circle'] == shop['magicCircle'] == 4 for s in pair), k)
    check(set(data['slots']) == {i['slot'] for i in items.values()} and len(data['slots']) == 6, '부위')
    check(set(effects) == set(data['slots']) | family('relic'), '조건부 효과')
    used = set()
    for i in items.values():
        keys = {i['main'], *i['options']}
        check(len(i['options']) == 2 and len(keys) == 3 and keys <= stats.keys(), i['id'])
        check(effect(i)['stat'] in stats, i['id'])
        used.update(keys)
    check(used == set(stats), '전체 스탯을 써야 함')
    check({i['main'] for i in items.values()} == set(stats), '주 스탯 24종')
    check({k for i in items.values() for k in i['options']} == set(stats), '보조 옵션 24종')
    check([g['id'] for g in grades] == ['common','fine','rare','hero','legend'], '등급 순서')
    check([g['level'] for g in grades] == [1,3,5,15,25], '레벨')
    check(len(forge) == 3 and sum(f['materials'] for f in forge) == 42, '강화 비용')
    for n, f in enumerate(forge, 1):
        check(f['to'] == n and f['successBP'] == BP and f['addMainQ'] == 1 and
              f['level'] == [2,7,15][n-1] and f['materials'] == 3*2**n, '강화')
    for n, g in enumerate(grades):
        check(g['mainQ'] == n + 2 and g['optionQ'] == [0,1,2,2,3][n], '등급 예산')
        check(g['mainQ'] + len(forge) + g['optionQ'] <= 12, '한 부위 3점')
    check(data['gearCapQ'] == 16 and data['passive']['addQ'] == 2, '장비 상한')
    check(len(set(shop['materials'])) == 8 and shop['standardPrice'] == [12,36,96] and
          shop['magicPrice'] == 120 and max(g['duplicate'] for g in grades) < min(shop['standardPrice']), '상점')
    check(ordinary['guarantee'] == 12 and bosses['guarantee'] == 20, '보장 주기')
    check(bosses['first'] == 'rare' and bosses['choice'] == 'legend', '선택 보상')
    check(set(bosses['groupBP']) == {'standard','magic','relic'} and
          sum(bosses['groupBP'].values()) == BP and min(bosses['groupBP'].values()) > 0, '품목군')
    check(len(ordinary['zones']) == 2 and len(ordinary['monsters']) == 9 and len(bosses['monsters']) == 3, '지역·적')
    check(len({m['id'] for m in ordinary['monsters'] + bosses['monsters']}) == 12, '적 id')
    for z in ordinary['zones'] + bosses['monsters']:
        row = z['gradeBP']
        check(len(row) == len(grades) and all(type(v) is int and v >= 0 for v in row), z['id'])
        if 'kills' in z:
            check(0 < sum(row) < BP and row[-1] == 0, z['id'])
        else:
            check(sum(row) == BP and sum(row[:2]) == 0 and row[-1] > 0, z['id'])
    for group, size, kind in [(ordinary['monsters'][:3], 8, 'standard'),
                              (ordinary['monsters'][3:], 4, 'standard'),
                              (bosses['monsters'], 3, 'relic')]:
        check(all(len(m['items']) == size for m in group), kind)
        check(Counter(k for m in group for k in m['items']) == Counter(family(kind)), kind)
    tree = ET.parse(sprite)
    ids = [el.get('id') for el in tree.iter() if 'id' in el.attrib]
    check(len(ids) == len(set(ids)), 'SVG id 중복')
    symbols = {el.get('id') for el in tree.iter() if el.tag.endswith('}symbol')}
    check({'eq-' + k for k in items} <= symbols, '장비 그림 누락')
    check(stat('armor', 9) == '5.625%' and stat('hp', 9) == '18', '전설 +3')
    check(math.isclose(26 * max(.6, (1-.25)*(1-.30)), 15.6), '피해 하한')


def hunt(zones):
    """연속 미획득 수의 분포를 유지해 지역을 넘어가는 보정까지 합산한다."""
    dry = [1.] + [0.] * (ordinary['guarantee'] - 1)
    expected = rare = 0
    for zone in zones:
        p = sum(zone['gradeBP']) / BP
        r = sum(zone['gradeBP'][2:]) / BP
        for _ in range(zone['kills']):
            hit = p + (1-p)*dry[-1]
            dry = [hit] + [v*(1-p) for v in dry[:-1]]
            check(math.isclose(sum(dry), 1), '확률 총합')
            expected += hit
            rare += r*(1-rare)
    return expected, rare


def verify_examples():
    """본문에 인용한 첫 순회, 특정 품목 확률과 비용 예가 달라지면 검토한다."""
    meadow, valley = ordinary['zones']
    check(round(hunt([meadow])[0], 3) == 2.253, '첫 들녘')
    total, rare = hunt([meadow, valley])
    check(round(total, 3) == 4.769 and round(100*rare, 2) == 46.62, '첫 순회')
    foes = {m['id']: m['items'] for m in ordinary['monsters']}
    for zone, kind, expected in [(meadow, 'horn', .1125), (valley, 'isle-002', .675)]:
        chance = zone['gradeBP'][2] / BP / len(foes[kind])
        check('stone-robe' in foes[kind] and math.isclose(chance*100, expected), '희귀 돌 로브')
    for b, expected in zip(bosses['monsters'], [.004, .006, .01]):
        chance = b['gradeBP'][-1] / BP * bosses['groupBP']['relic'] / BP / len(b['items'])
        check(math.isclose(chance, expected), '전용 전설')
    price = shop['standardPrice']
    check(price[0] + sum(b-a for a,b in zip(price,price[1:])) == 96, '희귀 차액')
    cost = len(data['slots']) * (price[-1] + sum(f['materials'] for f in forge))
    check(cost == 828 and math.ceil((cost-24)/107) == 8 and math.ceil((cost-24)/77) == 11, '재료 순회')
    # 전설 +3 들돌 지팡이와 제방 장갑의 합산 상한
    q = sum(grades[-1]['mainQ']+3 for key in ['erupt-staff','marsh-gloves']
            if items[key]['main'] == 'stagger')
    a = stats['stagger']
    extra = a['step'] * (min(a['cap'], 6 + min(q,data['gearCapQ'])/4) - 6)
    check(q == 18 and extra == 10, '자세 무너뜨리기 초과분')


def appendix():
    lines = ['# 장비 수치표', '', '[장비 설계안](PLAN_EQUIPMENT.md) · [도감과 계산기](equipment.html) · [원본 데이터](plan-data/equipment.json)', '',
             '이 표는 `python3 docs/check_equipment.py --refresh`로 갱신한다. 모든 확률은 마지막 표시에서만 반올림한다.', '']

    def table(headers, rows):
        lines.append('| ' + ' | '.join(headers) + ' |')
        lines.append('|' + ' --- |' * len(headers))
        for row in rows:
            lines.append('| ' + ' | '.join(map(str, row)) + ' |')
        lines.append('')

    lines.extend(['## 24개 스탯의 등급별 증가량', '',
                  '주 스탯은 +0에서 시작한다. 한 번 강화할 때마다 1Q 열만큼 오른다. 보조 옵션은 고급 1Q, 희귀·영웅 2Q, 전설 3Q다. 조건부 효과는 2Q다. 상한은 캐릭터와 장비를 합친 증가분이다.', ''])
    table(['항목','1Q', *[g['name'] for g in grades],'전설 +3','합산 상한'],
          [[a['name'],stat(k,1),*[stat(k,g['mainQ']) for g in grades],stat(k,9),stat(k,4*a['cap'])] for k,a in stats.items()])
    lines.extend(['## 부위별 장비 39종', '',
                  '고급은 A 고정, 희귀 이상은 A와 B 중 하나를 선택한다. 영웅부터 맨 끝 열의 효과가 열린다. 일반품과 깃든 장비는 부위 효과를 공유한다. 보스 전용품은 고유 효과만 쓴다.', ''])
    groups = {'standard':'일반품','magic':'깃든 장비'}
    for b in bosses['monsters']:
        for k in b['items']:
            groups[k] = b['name']
    for slot,name in data['slots'].items():
        lines.extend(['### '+name, ''])
        table(['이름','구분 또는 전용 보스','주 스탯','A','B','영웅 효과'],
              [[i['name'],groups.get(k,groups.get(i['family'])),*[stats[s]['name'] for s in [i['main'],*i['options']]],effect(i)['name']]
               for k,i in items.items() if i['slot'] == slot])
    lines.extend(['## 영웅 이상 조건부 효과', '', '조건을 충족한 사건 다음부터 4초 적용한다. 발동 순간부터 부위별 대기 시간은 12초다.', ''])
    table(['부위 또는 전용품','효과','발동 조건','4초간 증가량'],
          [[data['slots'][k] if k in data['slots'] else items[k]['name'],e['name'],e['trigger'],
            stats[e['stat']]['name']+' +'+stat(e['stat'],data['passive']['addQ'])] for k,e in effects.items()])
    lines.extend(['## 깃든 장비의 각성 주문', ''])
    table(['착용 장비','4서클 각성 후 첫 주문과 둘째 주문','둘째 주문 습득 과제'],
          [[items[k]['name'],' · '.join(s['name']+' ('+s['id']+')' for s in spell_pair(k)),spell_pair(k)[1]['learn']] for k in magic])
    lines.extend(['## 일반 몬스터의 드롭 목록', '',
                  '같은 줄 안에서 균등 추첨한다. 앞 세 종은 두 지역, 나머지 여섯 종은 실험일지를 마친 골짜기에서 등장한다. 빗등해파리는 비가 올 때만 나온다.', ''])
    table(['몬스터','품목당 조건부 확률','장비를 얻었을 때의 후보'],
          [[m['name'],pct(1/len(m['items'])),' · '.join(items[k]['name'] for k in m['items'])] for m in ordinary['monsters']])
    lines.extend(['## 일반 몬스터 순회 계산', '', '미획득 0회에서 출발한다. 장기 확률은 한 지역에서 계속 사냥할 때의 마리당 평균이다. 첫 두 줄은 각각 새로 시작한 경우다.', ''])
    rows = []
    for z in ordinary['zones']:
        p = sum(z['gradeBP'])/BP
        e,r = hunt([z])
        rows.append([z['name'],z['kills'],pct(p),pct(p/(1-(1-p)**ordinary['guarantee'])),f'{e:.4f}',pct(r)])
    total, chance = hunt(ordinary['zones'])
    check(math.isclose(hunt([dict(kills=12,gradeBP=[0]*5)])[0],1.), '12번째 보정')
    table(['구간','마릿수','기본 확률','장기 확률','평균 장비 수','희귀 이상 1개 이상'],
          rows+[['들녘 → 골짜기',sum(z['kills'] for z in ordinary['zones']),'지역별','지역별',f'{total:.4f}',pct(chance)]])
    lines.extend(['## 보스 재전의 전설 획득', '',
                  '첫 처치 직후부터 같은 보스에 도전한다. 목표 전용품은 한 종류를 미리 정하고 20번째에 그 장비를 선택한다. 20회당 평균은 자연 드롭과 선택 보상을 합친 개수다.', ''])
    rows = []
    for b in bosses['monsters']:
        p = b['gradeBP'][-1]/BP
        target = p*bosses['groupBP']['relic']/BP/len(b['items'])
        n = bosses['guarantee']
        def mean(r):
            return f'{(1-(1-r)**n)/r:.2f}회'
        rows.append([b['name'],pct(1-(1-p)**10),mean(p),pct(target),mean(target),f'{1+(n-1)*p:.2f}개'])
    table(['보스','10회 내 전설','첫 전설 평균','특정 전용 전설 1회 확률¹','목표까지 평균','전설 20회당 평균'],rows)
    lines.extend(['¹ 선택 보상이 없는 보통 재전 기준이다. 20번째에는 선택한 품목이 100%다.', ''])
    return '\n'.join(lines)


def update(path, content, refresh):
    if refresh:
        path.write_text(content,encoding='utf8')
    else:
        check(path.read_text(encoding='utf8') == content, f'{path.name} 불일치. --refresh 후 차이 확인')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--refresh', action='store_true')
    args = parser.parse_args()
    verify()
    verify_examples()
    update(ROOT/'PLAN_EQUIPMENT_TABLES.md', appendix(), args.refresh)
    path = ROOT/'equipment.html'
    html = path.read_text(encoding='utf8')
    payload = dict(data, stats=stats, pairs={k:dict(names=[s['name'] for s in spell_pair(k)], learn=spell_pair(k)[1]['learn']) for k in magic})
    script = json.dumps(payload,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    before, after = '<!-- equipment:start -->', '<!-- equipment:end -->'
    head, tail = html.split(before)
    _, tail = tail.split(after)
    embedded = sprite.read_text(encoding='utf8') + '<script type="application/json" id="data">'+script+'</script>'
    update(path, head+before+'\n'+embedded+'\n'+after+tail, args.refresh)
    print('장비 39종 · 24개 스탯 · 일반 9종 · 보스 3종 · 각성 12종 · 부록과 도감 확인')


if __name__ == '__main__':
    main()
