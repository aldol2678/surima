"""Design-only catalog contract; no network or runtime hooks."""
import csv, hashlib, json, re, unicodedata
from collections import Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parent
d=json.loads((ROOT/'monster-catalog.json').read_text())
art=json.loads((ROOT/'art-manifest.json').read_text())
E=d['entries']
def norm(s):return ''.join(c for c in unicodedata.normalize('NFKC',s).casefold() if c.isalnum())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
expected={f'{i:03}' for i in list(range(1,91))+list(range(101,119))+list(range(201,213))}
assert len(E)==len(expected)==120 and {e['id'] for e in E}==expected
assert len({norm(e['name']) for e in E})==120
assert Counter(e['category'] for e in E)=={'normal':90,'boss':18,'raid_boss':12}
assert all(e['category']==e['taxonomy']['major'] for e in E)
assert all(e['taxonomy']['subcategory'] in d['taxonomy']['major'][e['category']] for e in E)
assert len({(e['illustration']['sheet'],e['illustration']['slot']) for e in E})==120
assert all(e[k] for e in E for k in ('name','region','behavior','counterplay','reward','silhouette','encounter_proposal','counterplay_contract','gameplay_state'))
known={e['runtime_key']:e['verified_stats'] for e in E if e['runtime_key']}
assert known=={'fox':{'hp':45,'speed_mps':5.4},'horn':{'hp':130,'speed_mps':3.6},'spore':{'hp':38,'speed_mps':3.2},'giant':{'hp':950,'speed_mps':2.7}}
assert {e['id'] for e in E if e['status']=='implemented'}=={'010','011','012','104'}
assert all(e['gameplay_state']=='not_implemented' and e['verified_stats'] is None and e['runtime_key'] is None for e in E if e['status']!='implemented')
assert set(art)==set(d['sheets']) and len(art)==23
paths=set()
for k,a in art.items():
    ids=[e['id'] for e in sorted((e for e in E if e['illustration']['sheet']==k),key=lambda e:e['illustration']['slot'])]
    assert ids==a['ids_in_order'] and len(ids)<=a['rows']*a['columns']
    assert [e['illustration']['slot'] for e in sorted((e for e in E if e['illustration']['sheet']==k),key=lambda e:e['illustration']['slot'])]==list(range(1,len(ids)+1))
    p=(ROOT/a['webp_path']).resolve()
    assert p.parent==ROOT/'art' and p.exists() and p.stat().st_size==a['webp_size_bytes'] and sha(p)==a['webp_sha256']
    assert p.read_bytes()[:4]==b'RIFF' and p.read_bytes()[8:12]==b'WEBP'
    assert a['crop_coordinates_verified'] is False
    paths.add(p)
assert paths==set((ROOT/'art').glob('*.webp'))
assert len(art['sheet-077-083']['ids_in_order'])==7
with (ROOT/'monster-catalog.csv').open(encoding='utf-8-sig') as f:
    r=list(csv.DictReader(f))
assert [x['id'] for x in r]==[e['id'] for e in E]
assert all(x['name']==e['name'] for x,e in zip(r,E))
assert len({norm(e['behavior']) for e in E})==120
print('PASS 120 IDs, 120 normalized names, 120 unique behavior texts, 120 art slots, 90/18/12 categories; 4 existing runtime keys, 116 unimplemented; 23 WebP hashes; 120 CSV rows')
