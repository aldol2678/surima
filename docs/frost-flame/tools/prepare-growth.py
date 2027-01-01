"""Print a minimal growth.json candidate to stdout. Never opens a file for writing."""
from pathlib import Path
import sys,json
if len(sys.argv)!=2:sys.exit('python3 prepare-growth.py BASE_DIR > /new/temp/growth.json')
base=Path(sys.argv[1])/'src'/'growth.json'
s=base.read_text(encoding='utf-8')
d=json.loads((Path(__file__).resolve().parents[1]/'data'/'expansion.json').read_text(encoding='utf-8'))
before=json.loads(s)
decoder=json.JSONDecoder()
idx=s.index('{')+1
points=[]
keys={'classes','branches','trials','spells'}
def skip(i):
 while i<len(s) and s[i].isspace():i+=1
 return i
while True:
 k,idx=decoder.raw_decode(s,skip(idx))
 idx=skip(idx)
 if s[idx]!=':':raise ValueError(k)
 v,idx=decoder.raw_decode(s,skip(idx+1))
 if k in keys:
  if not isinstance(v,list) or not v:raise ValueError(k)
  existed={r['id'] for r in v}
  ids={r['id'] for r in d[k]}
  if existed&ids or len(existed)!=len(v) or len(ids)!=len(d[k]):raise ValueError('ID conflict '+k)
  if k=='spells' and {r['name'] for r in v}&{r['name'] for r in d[k]}:raise ValueError('name conflict')
  left=s[:idx-1].rstrip()
  add=''.join(',\n    '+json.dumps(row,ensure_ascii=False) for row in d[k])
  points.append((len(left),add))
  before[k].extend(d[k])
 idx=skip(idx)
 if s[idx]=='}':break
 if s[idx]!=',':raise ValueError(k)
 idx+=1
if len(points)!=4:raise ValueError('unexpected registry')
for pos,txt in reversed(points):s=s[:pos]+txt+s[pos:]
if json.loads(s)!=before:raise ValueError('mismatched output')
sys.stdout.write(s)
