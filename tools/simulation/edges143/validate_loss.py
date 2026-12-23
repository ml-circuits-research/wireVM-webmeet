"""Reconstruct every flat supervised address independently in shuffled, repeated rows.

The first small test counted the STOP of the first copy as the beginning
of the second one. This oracle enumerates each physical decision, including
STOP and examples without source order. It does not construct its answer
using expand, offsets, the torch policy, calls or target selection helpers.
"""
from pathlib import Path
import sys
import numpy as np
import torch

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from edges143 import labels,loss
from edges143.prepare import dest,base
from roles103.registry import read,digest,runs,dump


def oracle(x,lab,ids):
    sequence=[]
    within=[]
    cells=[]
    owner=[]
    usable=[]
    counts=[]
    mass=[]
    step=0
    start=0
    copies=[]
    for j,r in enumerate(ids.tolist()):
        begin,end=map(int,lab['steps'][r:r+2])
        a,b=x['addr_ptr'][r:r+2]
        addresses=x['addr'][a:b].tolist()
        local={address:k for k,address in enumerate(addresses)}
        assert len(local)==len(addresses)
        n=len(local)
        if r in ids[:j]:
            copies.append(dict(row=r,firstCell=start,step=step))
        for t in range(begin,end):
            sequence.append(t)
            within.append(j)
            lo,hi=lab['offsets'][t:t+2]
            for src,dst in lab['pairs'][lo:hi].tolist():
                owner.append(step)
                cells.append(start+local[src]*n+local[dst])
            counts.append(int(hi-lo))
            usable.append(bool(lab['safe_negative'][t]))
            active=n>0 and lab['active'][t] and lab['opmask'][t]
            w=.5/(end-begin)+.5*(t==begin)
            mass.append(w/len(ids) if active else 0.)
            start+=n*n
            step+=1
    return np.asarray(sequence),np.asarray(within),(owner,cells,counts,usable,mass),copies,start


def audit():
    from edges143.test_loss import fixture,supervision
    torch.set_num_threads(1)
    # An independent read of the disputed synthetic row. We keep the
    # earlier test and its original failure in the record.
    ix=np.array([0,0,1])
    seq,within,ref,duplicates,_=oracle(fixture(),supervision(),ix)
    example=dict(rows=ix.tolist(),steps=seq.tolist(),which=within.tolist(),
                 addresses=ref[1],owner=ref[0],duplicates=duplicates)
    rng=np.random.default_rng(731)
    packs={}
    for k,proof in labels.index().items():
        source=dest/'a'/k
        with np.load(source/'arrays.npz',allow_pickle=False) as data:
            x={key:data[key] for key in ('addr','addr_ptr','step_ptr','dynamic_ptr')}
        assert digest(source/'arrays.npz')==read(source/'proof.json')['cache']
        file=labels.bindings/k/'relations.npz'
        assert digest(file)==proof['cache']
        with np.load(file,allow_pickle=False) as src:
            lab={name:src[name] for name in src.files}
        translated=labels.convert(x,lab)
        order=rng.permutation(proof['rows'])
        episodes=steps=checked=empty=positions=0
        for start in range(0,len(order),24):
            block=order[start:start+24]
            # Span every physical training row. The appended duplicate
            # challenges both the ordinal in the pack and the local step.
            ids=np.r_[block,block[0]]
            seq,within,expected,duplicates,length=oracle(x,lab,ids)
            actual=loss.targets(translated,seq,ids,within,x,'cpu')
            for value,want in zip(actual[:4],expected[:4],strict=True):
                assert value.tolist()==want
            assert torch.equal(actual[-1],torch.tensor(expected[-1],dtype=torch.float32))
            assert len(duplicates)==1 and duplicates[0]['row']==ids[0]
            episodes+=len(ids)
            steps+=len(seq)
            checked+=len(expected[1])
            positions+=length
            empty+=int(length==0)
        packs[k]=dict(rows=len(order),choices=proof['decisions'],withRepeat=episodes,steps=steps,
                      coordinates=checked,positions=positions,emptyBatches=empty)
        print(k,steps,checked,flush=True)
    totals={k:sum(r[k] for r in packs.values()) for k in next(iter(packs.values()))}
    return dict(test=digest(here/'test_loss.py'),loader=digest(here/'labels.py'),
                loss=digest(here/'loss.py'),oracle=digest(here/'validate_loss.py'),control=base,
                proof=labels.PROOF,example=example,totals=totals,packs=packs)


if __name__=='__main__':
    output=audit()
    print(output['example'],output['totals'])
    print(dump(Path(sys.argv[1]),output))
