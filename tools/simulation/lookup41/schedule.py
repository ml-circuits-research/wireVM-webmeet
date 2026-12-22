"""Verify the exact lookup training packs, frozen controls and slot domains before fitting."""
from pathlib import Path
import json,sys,gzip,subprocess,collections
import numpy as np
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'product38'))
import exposures as e
out=e.root/'tests/lineage/simulation/lookup41'
def freeze(name,item):
    e.save(out/name,(json.dumps(item,indent=2)+'\n').encode())
def audit():
    sources=['plans-0-1-opus','compound-0-1-opus','relative-0-1-opus','controls-0','neighbours-0-1-2-3-4']
    controls=[out/'cases.jsonl',out/'transfer.jsonl']
    normalize=lambda t:' '.join(t.split()).casefold()
    reserved=set(normalize(json.loads(s)['text']) for p in controls for s in p.read_bytes().splitlines())
    ids=[out/('lookup41-'+k+'.ids.gz') for k in sources if not k.startswith('controls')]
    labels=subprocess.check_output(['node',here/'labels.mjs','--neighbours','--accepted',*ids])
    e.save(out/'labels-admitted.json',labels)
    packs=dict(e.load(e.root/'runs/mass38/toolVSS-mass38-names-731.json')['coverage'])
    assert packs==e.load(e.root/'runs/mass38/wireVSS-mass38-names-731.json')['coverage']
    packs['interrupted39']={}
    seen=set()
    parents=set()
    length=collections.Counter()
    calls=collections.Counter()
    writers=collections.Counter()
    actions=collections.Counter()
    accepted=set()
    for source in sources:
        rec=e.load(out/('lookup41-'+source+'.json'))
        assert not rec['excludedParents']
        for key,n in rec['shards'].items():
            qty=0
            for line in (e.root/'runs'/key/'scene.jsonl').open():
                r=json.loads(line)
                assert r['id'] not in seen and r['accepted'] and r['split']=='train'
                assert normalize(r['say']) not in reserved
                qty+=1
                seen.add(r['id'])
                parents.add(r['parent'])
                accepted.add(r['origin'])
                length[len(r['calls'])]+=1
                ops=[t['type'] for t in r['calls']]
                calls.update(ops)
                writers[r['writer']]+=1
                actions[len(ops)-ops.count('tool.draw-find')]+=1
            assert qty==n
            packs['mass38/'+key]=dict(rows=n)
    counts=collections.Counter()
    for key,info in packs.items():
        prefix=e.root/'runs'/key/'input4'
        cfg=e.load(prefix.with_suffix('.json'))
        assert cfg['menu']['ops']==[None]+[q['op'] for q in e.menu['operations'][1:]]
        assert cfg['trace']==e.sha(prefix.with_suffix('.jsonl').read_bytes())
        assert not info.get('trace') or info['trace']==cfg['trace']
        with np.load(prefix.with_suffix('.npz')) as z:
            assert not z['dev'].any()
            gold=z['gold']
            active=gold[z['mask']>0] if 'mask' in z.files else gold
            assert len(z['lens'])==info.get('rows',len(z['lens']))
            counts.update(e.menu['operations'][v]['op'] for v in active[:,2])
            info.update(trace=cfg['trace'],rows=len(z['lens']),decisions=len(gold))
    freeze('schedule.json',dict(sources=packs,rows=sum(q['rows'] for q in packs.values()),added=len(seen),
        addedOrigins=len(accepted),addedParents=len(parents),newCalls=length,actionsExceptFind=actions,newOperations=calls,
        authors=writers,menu=[dict(op=op['op'],count=counts[op['op']]) for op in e.menu['operations']],
        development={p.name:e.sha(p.read_bytes()) for p in controls}))
    print('rows',sum(q['rows'] for q in packs.values()),'new',len(seen),writers,actions,'missing',[op['op'] for op in e.menu['operations'] if not counts[op['op']]])
if __name__=='__main__':audit()
