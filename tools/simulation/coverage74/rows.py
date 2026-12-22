"""Recover each positively supervised drawing row, including its earlier turns.

Use the final packs, in their original order, rather than counting generated
prompts. The compose71 schedule includes the aligned 131,488 and six additions.
"""
from collections import Counter
from pathlib import Path
import gzip
import hashlib
import json
import sys

import numpy as np

root=Path(__file__).resolve().parents[3]
ledger=root/'tests/lineage/simulation'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
scratch=Path(sys.argv[1])
read=lambda p:json.loads(p.read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
compact=lambda v:json.dumps(v,separators=(',',':'),ensure_ascii=False).encode()
schedule=ledger/'compose71/schedule.json'
spec=read(schedule)
prior=read(ledger/'align66/schedule.json')
assert {k:v for k,v in spec['sources'].items() if k in prior['sources']}==prior['sources']
assert prior['rows']==131488 and spec['rows']==140296
dest=scratch/'coverage74'
dest.mkdir(exist_ok=True)
def collect(key,trace,selected):
    name=Path(key).name.removeprefix('bound54-').removeprefix('relabel54-').removeprefix('mass38-')
    if name=='stories35-scene':name='stories35'
    wanted={uid for i,uid,ops in selected}
    if name=='exchanges-v1':
        replay=map(json.loads,(scratch/'fit70/exchange-replay.jsonl').open())
        kept=(r for r in replay if not r['relabel'].get('reason'))
        for i,(row,t) in enumerate(zip(kept,trace,strict=True)):
            uid='exchange-'+str(i)
            snapshot=row.pop('fit70',None)
            assert row==t
            if uid in wanted:yield uid,dict(snapshot,kind='exchange')
    elif name.startswith('changed-'):
        chosen={(trace[i]['key'],uid) for i,uid,ops in selected}
        for r in map(json.loads,(scratch/'latest/full.jsonl').open()):
            if (r['key'],r['id']) in chosen:yield r['id'],dict(r,kind='live')
    elif name.startswith('conversationPlans38-'):
        with gzip.open(data/'conversationPlans38'/name.split('-')[1]/'records.jsonl.gz') as src:
            for doc in map(json.loads,src):
                if not doc.get('accepted'):continue
                for i,t in enumerate(doc['turns']):
                    uid=doc['id']+'#'+str(i)
                    if uid in wanted:
                        yield uid,dict(kind='conversation',syntax=t['syntax'],calls=t['calls'],
                          prior=doc['turns'][:i],initial=doc['initial']['scene'],say=t['say'])
    else:
        for r in map(json.loads,(root/'runs'/name/'scene.jsonl').open()):
            if r['id'] in wanted:
                assert r['split']=='train'
                yield r['id'],dict(r,kind='scene')

def extract(key,batch):
    pack=root/'runs'/key
    menu=read(pack/'input4.json')['menu']
    raw=(pack/'input4.jsonl').read_bytes()
    assert sha(raw)==batch['trace']
    trace=list(map(json.loads,raw.splitlines()))
    with np.load(pack/'input4.npz') as z:
        assert not z['dev'].any()
        gold=z['gold']
        mask=z['mask'] if 'mask' in z else np.ones(len(gold))
    cuts=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)] if len(gold) else [0]
    assert len(cuts)==batch['rows']+1
    selected=[]
    for i,(a,b,t) in enumerate(zip(cuts[:-1],cuts[1:],trace,strict=True)):
        ops=[menu['ops'][v] or 'STOP' for v in gold[a:b][mask[a:b]>0,2]]
        if any(v.startswith('tool.draw-') for v in ops):
            selected.append((i,t.get('id',f'exchange-{i}'),ops))
    if not selected:return
    src=dict(collect(key,trace,selected))
    assert len(src)==len(selected),(key,len(selected),len(src))
    for index,uid,ops in selected:
        r=src[uid]
        t=trace[index]
        plan=t.get('plan') or (t.get('relabel') or {}).get('plan') or r['calls']
        assert sha(compact(plan))==t['labels'],(key,uid)
        assert [c['type'] for c in plan]+['STOP']==ops,(key,uid,ops)
        assert t.get('input',t.get('syntax')) in (sha(compact(r['syntax'])),sha(r['syntax'].encode())),(key,uid)
        state=r.get('state',{})
        scene=r.get('scene',state.get('scene',r.get('initial')))
        past=r.get('history',r.get('prior',[]))
        context=t.get('context',t)
        prior=[q['calls'] for q in past]
        yield dict(key=key,i=index,id=uid,split='base' if key in prior_sources else 'added',
          syntax=r['syntax'],say=r.get('say'),calls=plan,focus=r.get('focus',state.get('focus','')),
          scene=[(o['id'],o['label']) for o in scene['objects']] if scene else None,
          empty=not scene['objects'] and not scene['bars'] if scene else None,
          history=context.get('history'),prior=prior,
          profile=bool(state.get('openQuestion') or r.get('profile')),
          spans=r['kind']=='live' or t.get('liveOpening',False) or t.get('corrected',False) or
            'composition60-' in key or 'repacked/' in key,
          old='bound54-' in key or 'relabel54' in key)

prior_sources=set(prior['sources'])
total=Counter()
for key,batch in spec['sources'].items():
    name=key.replace('/','_')+'.jsonl.gz'
    selected=list(extract(key,batch))
    blob=b''.join(compact(r)+b'\n' for r in selected)
    out=dest/name
    if out.exists():assert gzip.decompress(out.read_bytes())==blob
    else:
        with out.open('xb') as handle:handle.write(gzip.compress(blob,compresslevel=1,mtime=0))
    total.update(r['split'] for r in selected)
    print(key,batch['rows'],len(selected),flush=True)
print('Total',total,sha(schedule.read_bytes()))
