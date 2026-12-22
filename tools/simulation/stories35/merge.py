"""Assemble linked turns with unchanged history. Keep all failed alternatives in the source ledger."""
import json,sys,time
from pathlib import Path
from collections import Counter
from hashlib import sha256
root=Path(__file__).resolve().parents[3]
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription'
run=root/'runs/stories35'
run.mkdir(exist_ok=True,parents=True)
rows=lambda f:list(map(json.loads,f.read_bytes().splitlines()))
read=lambda p:json.loads(p.read_bytes())
def save(f,items):
    b=b''.join((json.dumps(t,ensure_ascii=False,separators=(',',':'))+'\n').encode() for t in items)
    if f.exists():assert b==f.read_bytes(),f
    else:
        with f.open('xb') as stream:stream.write(b)
def materialize():
    originals=rows(data/'stories/accepted.jsonl')
    index={r['id']:i for i,r in enumerate(originals)}
    held=set()
    for panel in ('invariance35','stories35'):
        held.update(read(root.parent/f'nlu-demo/benchmarks/webmeet/cases/context/{panel}/exclude.json'))
    def overlap(t):
        return sha256(' '.join(t.split()).lower().encode()).hexdigest() in held
    for r in originals:
        assert not overlap(r['say']) and r['split']=='train'
    seen={(r['parent'],r['say']) for r in originals}
    mapping=list(range(len(originals)))
    audit=[]
    yield from originals
    for name in ('linked','gaps'):
        folder=data/name
        alts={q['id']:q for q in rows(folder/'alternatives.jsonl')}
        for packet in rows(folder/'inputs.jsonl'):
            dest=folder/'replay'/f"{packet['i']}.json"
            while not dest.exists() and '--stream' in sys.argv:time.sleep(2)
            for uid,entry in zip(packet['ids'],rows(dest),strict=True):
                assert uid==entry['id']
                alt=alts[uid]
                j=index[alt['original']]
                r=originals[j]
                assert entry['parent']==r['parent']==alt['parent']
                verdict=dict(id=uid,original=r['id'],index=j)
                audit.append(verdict)
                if not entry['admitted']:
                    verdict['reason']='noAgreement' if not entry['matched'] else 'notExecutable'
                    continue
                assert not overlap(entry['say'])
                key=(r['parent'],entry['say'])
                if key in seen:
                    verdict['reason']='duplicate'
                    continue
                seen.add(key)
                current={**r,'id':uid,'calls':alt['calls'],'after':alt['after']}
                for k in ('say','syntax','reply','replySyntax'):current[k]=entry[k]
                assert len(current['calls'])<=len(r['calls'])
                verdict['reason']='accepted'
                mapping.append(j)
                yield current
    save(run/'assignments.jsonl',audit)
    save(run/'rehearsal.json',[mapping])
    print('Original',len(originals),'total',len(mapping),'extra',Counter(t['reason'] for t in audit),flush=True)

if __name__=='__main__':
    save(run/'scene.jsonl',list(materialize()))
