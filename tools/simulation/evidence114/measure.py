"""Where do paired training requests disagree at exactly the same policy prefix?

The output compares teacher-forced raw logits. Neither the editor's symbolic
corrections nor a predicted action can influence a later prefix in this probe.
No optimizer, dynamic oracle, or evaluation input is loaded.
"""
from collections import Counter
from pathlib import Path
import gzip
import sys

import numpy as np
import torch

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.probe import load_fit, policy
from roles103.registry import digest, dump, encode, root, runs, read
from consistency114.adapter import load, aligned_probabilities
from consistency114.prepare import CONTROL, directory, shards
from consistency114.check import cpu_data


def reader(path, info):
    batch, meta, mask = cpu_data(path, None)
    assert meta['menu']['dataset'] == info['dataset'] and mask is None
    codes = {k:i+1 for i,k in enumerate(info['roles'])}
    lut=np.array([0]+[codes.get(k,0) for k in batch.roles],dtype=np.int32)
    batch.edges[:,1]=lut[batch.edges[:,1]]
    batch.roles=info['roles']
    return batch,meta,mask


def logits(model, seq):
    embedded, ids, types, rows, y=seq
    return model(model.embed(*embedded),ids,types,rows,y[:,1],y[:,2],previous=y[:,3:-1])


def facts(left,right,y,right_y=None):
    if right_y is None:right_y=y
    assert left.shape[:y.ndim]==right.shape[:y.ndim]==y.shape
    left,right=left.float(),right.float()
    pick=left.argmax(-1),right.argmax(-1)
    def p(z,g):
        return z.softmax(-1).gather(-1,g.clamp_min(0).unsqueeze(-1)).squeeze(-1)
    return pick[0]==y,pick[1]==right_y,p(left,y),p(right,right_y),pick


def group(items, field):
    out={}
    for d in items:
        k=field(d)
        a=out.setdefault(k,Counter())
        a['decisions']+=1
        for key in ('full','bare','fullP','bareP','bareOK','nonGoldMass','extraWin','extraMass','complete','earlierExact'):
            a[key]+=d[key]
        a['bareOnly']+=d['bare'] and not d['full']
        a['fullOnly']+=d['full'] and not d['bare']
        a['bareOnlyExtra']+=d['bare'] and d['extraWin']
        a['bareOnlyAtCleanPrefix']+=d['bareOK'] and not d['full'] and d['earlierExact']
    return out


def inspect(pair,whole,isolated,menu,labels):
    # Both projections see the same verified actions and earlier argument
    # choices. Full-only addresses are retained during normalization.
    sop,ss=whole
    sop,ss=sop[pair['full']],ss[pair['full']]
    top,ts=isolated
    gold=pair['batch'][-1]
    labels=labels[pair['full']]
    op=facts(sop,top,gold[:,2])
    args=facts(ss,ts,labels[:,3:],gold[:,3:])
    align=aligned_probabilities(pair,ts)
    spare=pair['slots']['fullOnly']
    spare_mass=torch.zeros_like(ss)
    spare_mass[spare[:,0],spare[:,1],spare[:,2]]=1
    won=spare_mass.gather(-1,args[-1][0].unsqueeze(-1)).squeeze(-1).bool()
    masses=(ss.softmax(-1)*spare_mass).sum(-1)
    assert torch.equal(args[1]&align['legal'],align['correct'])
    clean=Counter()
    step=Counter()
    for i,ref in enumerate(gold):
        b=int(pair['batch'][3][i])
        assert int(ref[0])==int(pair['bareRows'][b])
        seq=int(pair['sourceRows'][b])
        name=menu['ops'][int(ref[2])] or 'STOP'
        mark='edit' if bool(pair['edits'][i]) else 'observation'
        def record(slot,ok1,ok2,p1,p2,complete=True,extra=False,mass=0.0):
            earlier=clean[b]==0
            clean[b]+=int(not ok1 or not ok2)
            aligned=bool(complete)
            assert np.isfinite(float(p1)) and np.isfinite(float(p2))
            return dict(row=seq,step=step[b],kind=mark,operation=name,slot=slot,
                        full=bool(ok1),bare=bool(ok2),fullP=float(p1),bareP=float(p2),
                        bareOK=bool(ok2) and aligned,complete=bool(complete),
                        earlierExact=earlier,nonGoldMass=(1-float(p2)) if ok2 and aligned else 0.0,
                        extraWin=bool(extra),extraMass=float(mass))
        yield record('action',*(v[i] for v in op[:4]))
        for j,role in enumerate(menu['slots'][int(ref[2])]):
            assert gold[i,3+j]>=0 and labels[i,3+j]>=0 and align['legal'][i,j]
            yield record(str(role),args[0][i,j],align['correct'][i,j],args[2][i,j],args[3][i,j],
                         align['complete'][i,j],won[i,j],masses[i,j])
        step[b]+=1


@torch.inference_mode()
def measure(tag,stage,part,dest):
    assert stage in ('order74','blend86','pairs96','repair112') and part in range(len(shards))
    torch.set_num_threads(1)
    fit=load_fit()
    base=runs/'mass38'/('wireVSS-mass38-'+stage+'-731.zip')
    lock=read(base.with_suffix('.json'))
    assert digest(base)==lock['sha256']
    info,state=fit.unpack(base)
    assert info['mode']=='wireVSS' and info['argumentContext']=='prefix'
    spec=read(CONTROL)
    if stage=='repair112':assert info['simulation']['relabel']==digest(CONTROL)
    if stage=='order74':assert spec['parents']['wireVSS']==digest(base)
    name='mass38/'+shards[part]
    master,meta,_=reader(runs/name/'input4',info)
    menu=meta['menu']
    adapter=load(tag,name,reader,info)
    assert adapter and not master.dev.any()
    model=policy(fit,info,state,menu).requires_grad_(False)
    gains=state['gain.weight'].view(len(menu['ops']),-1)
    assert not gains[torch.from_numpy(master.gold[:,2]).long()].any()
    ids=adapter.original
    ordered=ids[np.argsort(master.lens[ids],kind='stable')]
    records=[]
    for start in range(0,len(ordered),24):
        seq=ordered[start:start+24]
        batch=master.batch(seq)
        pair=adapter.select(seq,batch[-1])
        assert torch.equal(pair['full'],torch.arange(len(batch[-1])))
        records.extend(inspect(pair,logits(model,batch),logits(model,pair['batch']),menu,batch[-1]))
        if start%240==0:print(stage,name,start,len(ordered),len(records),flush=True)
    assert len({r['row'] for r in records})==len(ids)
    assert len([r for r in records if r['slot']=='action'])==len(adapter.teacher.gold)
    out=Path(dest)
    out.mkdir(exist_ok=True,parents=True)
    file=out/f'part-{part}.jsonl.gz'
    with file.open('xb') as f:f.write(gzip.compress(b''.join(encode(r)+b'\n' for r in records),mtime=0))
    parts=[here/'measure.py',here.parent/'roles103/probe.py',here.parent/'web31/continue.py',
           here.parent/'consistency114/check.py',here.parent/'consistency114/adapter.py',
           root/'models/common/training/policy.py',root/'models/wireVSS/training/policy.py',
           root/'models/common/training/batches.py']
    doc=dict(stage=stage,archive=digest(base),tag=tag,control=digest(CONTROL),paired=digest(directory(tag)/'packs.json'),
             source=name,rows=len(ids),trace=digest(file),scripts={str(k.relative_to(root)):digest(k) for k in parts},
             scope='Training diagnostics on exact prefixes only. No predicted tool execution.',
             summary=group(records,lambda d:d['kind']+'/'+('action' if d['slot']=='action' else 'pointer')),
             fields=group(records,lambda d:d['operation']+'.'+d['slot']))
    print(dump(out/f'part-{part}.json',doc),doc['summary'])


if __name__=='__main__':measure(sys.argv[1],sys.argv[2],int(sys.argv[3]),sys.argv[4])
