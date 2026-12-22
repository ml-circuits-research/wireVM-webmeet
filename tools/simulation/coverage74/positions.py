"""Count distinct training plans separately from wording rows and compare frozen visible outcomes."""
from pathlib import Path
import json
import gzip
from collections import Counter
from hashlib import sha256

root=Path(__file__).resolve().parents[3]
base=root/'tests/lineage/simulation'
here=base/'coverage74'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/composition60'
def read(path):
    return json.loads(path.read_bytes())
def rows(path,sha=None):
    text=gzip.decompress(path.read_bytes())
    if sha:assert sha256(text).hexdigest()==sha
    return [json.loads(row) for row in text.splitlines()]

def inventory(four):
    summary={'count':len(four)}
    for i in (2,3):
        summary[str(i+1)]=dict(sorted(Counter(s[i] for s in four).items()))
    summary['either']={k:sum(k in seq[2:] for seq in four) for k in ['arrow','rename','node']}
    summary['any']=sum(bool({'arrow','rename','node'}&set(seq[2:])) for seq in four)
    return summary
four=[]
unique={}
for r in rows(here/'exposure.jsonl.gz'):
    if r['split']!='added' or len(r['changes'])!=4:continue
    seq=tuple(t['action'] for t in r['changes'])
    four.append(seq)
    key=r['id'].rsplit('-',1)[0]
    assert unique.setdefault(key,seq)==seq
assert len(four)==7301
comparison={'wordings':inventory(four),'distinctPlans':inventory(unique.values())}
training={p['id'] for p in rows(data/'plans.jsonl.gz') if p['split']=='train'}
assert unique.keys()<=training
for stage in ('align66','compose71'):
    reports=read(here/('diversity-'+stage+'.json'))['sources']
    scores=Counter()
    by_length={i:Counter() for i in range(1,5)}
    for name,source in reports.items():
        raw=base/'composition60'/stage/('wireVSS-'+name+'-atomic.jsonl.gz')
        examples=rows(raw,source['raw'])
        assert not training.intersection(r['parent'] for r in examples)
        assert len(examples)==source['n']
        for r in examples:
            k=len(r['actions'])
            assert k==len(r['steps'])
            counts=dict(messages=1,passed=int(r['pass']),effects=sum(r['steps']),requested=k,
                        extra=int(bool(r.get('extra'))),read=int(r['read']))
            scores.update(counts)
            by_length[k].update(counts)
    assert scores['passed']==sum(t['pass'] for t in reports.values())
    assert scores['effects']==sum(t['effects'] for t in reports.values())
    comparison[stage]=dict(totals=scores,lengths=by_length)
for stage in ('plain72','prefix73'):
    key=base/'lookup41'/('wireVSS-'+stage+'-transfer')
    examples=rows(key.with_suffix('.jsonl.gz'),read(key.with_suffix('.json'))['raw'])
    count=Counter()
    for r in examples:
        calls=r['base']['calls']
        for i,c in enumerate(calls):
            if c['type']!='tool.draw-arrow':continue
            left,right=(c['args'][k] for k in ['from','to'])
            group='self' if left==right else 'other'
            count[group]+=1
            if i>=2 and all(t['type']=='tool.draw-find' for t in calls[i-2:i]):
                first,second=(t['args']['query'] for t in calls[i-2:i])
                count[group+('DifferentWords' if first!=second else 'SameWords')]+=1
    comparison[stage]=count
out=here/'positions.json'
body=json.dumps(comparison,indent=2)+'\n'
if not out.exists():out.write_text(body)
assert out.read_text()==body
for k,v in comparison.items():print(k,v.get('totals',v))
