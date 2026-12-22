"""Derive the literal roles from the actual domain. Preserve all eligible pointers."""
import json,sys,subprocess
from pathlib import Path
from collections import defaultdict,Counter
from hashlib import sha256
import numpy as np
here=Path(__file__).resolve().parent
repo=here.parents[2]
work=repo/'runs/source36'
work.mkdir(exist_ok=True)
audit=repo/'tests/lineage/simulation/source36'
ledger=repo/'tests/lineage/simulation/coverage'
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:sha256(p.read_bytes()).hexdigest()
def extract():
    pack=repo/'runs/stories35/scene'
    gate=read(ledger/'scene.json')
    assert gate['pass'] and not gate['missing'] and gate['trace']==digest(pack/'input4.jsonl')
    assert gate['accepted']==digest(repo/'runs/stories35/scene.jsonl')
    meta=read(pack/'input4.json')
    menu=meta['menu']
    classes=read(ledger/'classes.json')['classes']
    kind=classes.index('vm.value')
    n=menu['constants']
    with np.load(pack/'input4.npz') as z:
        wire,types,edges,offset,memory,gold,lens=[z[k] for k in ('wire','types','edges','offset','memory','gold','lens')]
    hist=defaultdict(Counter)
    assert len(lens)==gate['turns'] and len(gold)==gate['decisions']
    for _,_,op,*indices in gold.tolist():
        for j,a in enumerate(indices):
            if a>=0:hist[op*16+j]['catalog' if a<n else 'dynamic']+=1
    roles=sorted(k for k,c in hist.items() if not c['catalog'] and menu['domain'][k//16][k%16][kind])
    assert 0<len(roles)<=8
    print('Dynamic source roles',roles,flush=True)
    result=[]
    k=0
    boundaries=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    choices=defaultdict(Counter)
    with (work/'features.bin').open('xb') as out,subprocess.Popen(['node',here/'export.mjs'],stdin=subprocess.PIPE,stdout=out,text=True) as child:
        for t,size in enumerate(lens.tolist()):
            ids=np.r_[np.arange(1,n+1),wire[k:k+size]]
            k+=size
            items=gold[boundaries[t]:boundaries[t+1]].tolist()
            data=dict(types=types[ids].tolist(),start=n+int(memory[t]),end=n+items[0][1],kind=kind,calls=[])
            data['edges']=[[] if j<n else edges[offset[u]:offset[u+1]].tolist() for j,u in enumerate(ids)]
            for turn,(_,stop,op,*args) in enumerate(items):
                slots=[]
                for j,a in enumerate(args):
                    r=op*16+j
                    if a<0 or r not in roles:continue
                    domain=menu['domain'][op][j]
                    peers=[i for i,y in enumerate(data['types'][:n+stop]) if domain[y]]
                    assert a in peers and data['types'][a]==kind
                    slots.append(dict(ids=peers,role=roles.index(r)))
                    choices[r]['slots']+=1
                    choices[r]['alternatives']+=len(peers)-1
                    choices[r]['catalogAvailable']+=sum(p<n for p in peers)
                    choices[r]['ordinal.'+str(turn)]+=1
                    result.append(dict(t=t,action=turn,op=op,slot=j,ids=peers,y=peers.index(a)))
                data['calls'].append(dict(slots=slots,args=[a for a in args if a>=0]))
            child.stdin.write(json.dumps(data)+'\n')
        child.stdin.close()
        assert child.wait()==0
    assert (work/'features.bin').stat().st_size==sum(len(t['ids']) for t in result)*4*96
    summary=dict(accepted=gate['accepted'],gate=digest(ledger/'scene.json'),trace=meta['trace'],roles=roles,kind=kind,
       names={r:[menu['ops'][r//16],menu['slots'][r//16][r%16]] for r in roles},
       distribution=hist,choices=choices,labels=len(result),sha256=digest(work/'features.bin'),
       verdict='Catalog answers are not training targets for these dynamic values. Retain all competitors in the softmax.',
       **{'pass':all(choices[r]['slots'] and choices[r]['alternatives'] for r in roles)})
    with (work/'slots.json').open('x') as f:json.dump(result,f)
    summary['labelsDigest']=digest(work/'slots.json')
    with (audit/'coverage.json').open('x') as f:json.dump(summary,f,indent=2);f.write('\n')
    print(summary['names'],summary['labels'],summary['pass'])
if __name__=='__main__':extract()
