"""Publish only replacement plans, original coordinates, failures and hashes."""
from pathlib import Path
from collections import Counter
import gzip,json,hashlib,sys
here=Path(__file__).resolve().parents[3]
out=here/'tests/lineage/simulation/relabel57'
data=here.parent/'sop-llm-dataset/datasets/common/simulation/batches/relabel57'
data.mkdir(exist_ok=True)
tmp=Path(sys.argv[1])
read=lambda name:list(map(json.loads,(tmp/name).open()))
review=json.loads((out/'review.json').read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
def save(p,b):
    if p.exists():assert p.read_bytes()==b
    else:p.write_bytes(b)
def dump(p,r):save(p,(json.dumps(r,indent=2)+'\n').encode())
def lines(p,rows):
    raw=b''.join((json.dumps(r,separators=(',',':'),ensure_ascii=False)+'\n').encode() for r in rows)
    save(p,gzip.compress(raw,mtime=0))
    return sha(raw)
def key(r):return r['key'],r['i']
audit={}
repairs=read('latest/quoted.jsonl')
attempts=repairs+sum((read('recover%d.jsonl'%i) for i in range(6)),[])
assert len(attempts)==len(set(map(key,attempts)))==6772
for name in ['first','correct0','latest/quoted']:
    rows=read(name+'.jsonl')
    assert list(map(key,rows))==list(map(key,repairs))
    audit[name]=dict(accepted=sum('reason' not in r for r in rows),rows=len(rows))
    if name!='latest/quoted':
        audit[name]['raw']=lines(out/(name+'.jsonl.gz'),rows)
stats={}
for r in attempts:
    ref=review.get(r['key'],{}).get(str(r['i']))
    name='omitted'
    if ref:
        assert ref['originalLabels']==r['originalLabels'] and ref['id']==r['id']
        name=ref['reason']
    elif r in repairs:name='exchanges'
    r['group']=name
    stats.setdefault(name,Counter())['verified' if 'plan' in r else r['reason']]+=1
current={key(r):r for r in attempts if 'plan' in r}
for r in read('latest/full.jsonl'):
    if r['origin']=='opening':continue
    assert current.pop(key(r))['plan']==r['plan']
for i,r in enumerate(read('exchangea/rows.jsonl')):
    if r.get('corrected'):
        assert current.pop(('exchanges-v1',i))['plan']==r['relabel']['plan']
assert not current
manifest=dict(split='train',key=['key','i'],review=sha((out/'review.json').read_bytes()),
    rows=len(attempts),counts=stats,sha256=lines(data/'repairs.jsonl.gz',attempts))
dump(data/'manifest.json',manifest)
dump(out/'summary.json',dict(attempts=audit,**manifest))
save(out/'duplicates.json',(tmp/'duplicates.json').read_bytes())
print(manifest)
