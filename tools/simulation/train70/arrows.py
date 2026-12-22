"""Record prediction-level arrow roles separately from execution and board correctness."""
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import sys

root=Path(__file__).resolve().parents[3]
base=root/'tests/lineage/simulation/lookup41'
sha=lambda payload:hashlib.sha256(payload).hexdigest()
fixture=(base/'transfer.jsonl').read_bytes()
assert sha(fixture)=='e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170'
cases={r['id']:r for r in map(json.loads,fixture.splitlines())}
for stage in sys.argv[1:]:
    name='wireVSS-'+stage+'-transfer'
    body=gzip.decompress((base/(name+'.jsonl.gz')).read_bytes())
    source=json.loads((base/(name+'.json')).read_bytes())
    assert sha(body)==source['raw'] and source['fixtures']==sha(fixture)
    rows=[]
    counts=Counter()
    for r in map(json.loads,body.splitlines()):
        goals=cases[r['id']]['goals']
        calls=r['base']['calls']
        expected=[('obj'+str(g['target']+1),'obj'+str(g['to']+1)) for g in goals if g['action']=='arrow']
        actual=[(c['args']['from'],c['args']['to']) for c in calls if c['type']=='tool.draw-arrow']
        if not expected and not actual:continue
        want,got=Counter(expected),Counter(actual)
        direct=want&got
        reverse=Counter((b,a) for (a,b),n in (want-direct).items() for _ in range(n))&(got-direct)
        self_count=sum(a==b for a,b in actual)
        correct=sum(direct.values())
        reversed_count=sum(reverse.values())
        left=len(actual)-self_count-correct-reversed_count
        assert left>=0
        metric=dict(rowsWithRequestedArrow=int(bool(expected)),requested=len(expected),attempted=len(actual),
                    correct=correct,reversed=reversed_count,self=self_count,other=left,
                    unexpected=int(not expected)*len(actual),
                    requestedPass=int(bool(expected) and r['base']['flags']['pass']))
        rows.append(dict(id=r['id'],wanted=expected,actual=actual,**metric))
        counts.update(metric)
    result=json.loads(json.dumps(dict(stage=stage,raw=sha(body),weights=source['weights'],counts=counts,rows=rows)))
    path=base/(name+'-arrows.json')
    if not path.exists():
        with path.open('x') as f:json.dump(result,f,indent=2);f.write('\n')
    assert json.loads(path.read_bytes())==result
    print(stage,dict(counts))
