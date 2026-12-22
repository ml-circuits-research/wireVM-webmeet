"""Keep both readings of a colour or shape in one training family."""
import json,sys
from pathlib import Path
from hashlib import sha256
from collections import Counter
root=Path(__file__).resolve().parents[3]
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'
out=root/'runs/balanced34'
out.mkdir(exist_ok=True)
rows=lambda path:list(map(json.loads,path.read_bytes().splitlines()))
def save(name,records):
    dest=out/(name+'.jsonl')
    body=b''.join((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode() for r in records)
    if '--check' in sys.argv:assert dest.read_bytes()==body
    else:
        with dest.open('xb') as f:f.write(body)
    return sha256(body).hexdigest()
def main():
    original=[r for r in rows(data/'accepted.jsonl')+rows(data/'subscription/retry/accepted.jsonl') if not r['history']]
    base=original+rows(data/'subscription/multiple/accepted.jsonl')
    assert len(base)==1804
    prior=root/'runs/order32/scene.jsonl'
    if prior.exists():assert rows(prior)==base
    source=data/'subscription/balanced'
    goals={t['parent']:t for t in rows(source/'goals.jsonl')}
    verified={r['id']:r for r in rows(source/'verification.jsonl') if r['accepted']}
    new=rows(source/'accepted.jsonl')
    assert [r['id'] for r in new]==list(verified)
    parents={r['parent'] for r in new}
    assert len(parents)==len(new)
    audit=[]
    for r in new:
        p=r['parent']
        g=goals[p]
        v=verified[r['id']]
        assert v['parent']==p and v['matched'] and v['manner']==r['how']==g['how'] and v['reachable'] and not v['overlap']
        assert len(r['calls'])==1 and g['branches'][0]['calls']==r['calls']
        sibling=g.get('sibling')
        if sibling:
            other=goals[sibling]
            assert sibling in parents and other['sibling']==p and other['scene']==g['scene']
            a,b=(g,other) if g['how']=='creation' else (other,g)
            assert a['how']=='creation' and b['how']!='creation'
            assert a['branches'][0]['calls'][0]['args']['name']==b['branches'][0]['calls'][0]['args']['value']
            r['parent']=b['parent']
        audit.append(dict(id=r['id'],family=r['parent'],original=p,sibling=sibling,job=v['job'],batch=v['index']))
    all_rows=base+new
    assert len({r['id'] for r in all_rows})==len(all_rows)
    assert all(r['split']=='train' and not r['history'] for r in all_rows)
    assert len({(json.dumps(r['scene'],sort_keys=True),r['say']) for r in all_rows})==len(all_rows)
    groups=Counter(Counter(r['parent'] for r in new).values())
    summary=dict(base=len(base),extra=len(new),added=len(new),groups=groups,
                 scene=save('scene',all_rows),assignments=save('order',audit))
    save('summary',[summary])
    print(summary)
if __name__=='__main__':main()
