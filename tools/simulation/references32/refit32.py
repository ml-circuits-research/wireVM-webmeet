"""Compare two allocations of the same teaching budget, paired within a parent and seed."""
from importlib import import_module
from pathlib import Path
import sys
import time

import numpy as np
import torch

from delta import parent, ledger, work, read, root, save, sha

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from prepare import write
web = import_module('web31.continue')


def schedule(seed, new, confirmed):
    rng = np.random.default_rng(seed)
    passes = []
    assert np.all(new.actions == 2) and len(new.actions) % 2 == 0
    for _ in range(3):
        # Even IDs are preceding inspections. The next odd ID is the edit on the same branch.
        slots = rng.permutation(len(new.actions))
        old = rng.choice(confirmed, size=len(slots), replace=False)
        batches = []
        for j in range(0,len(slots),12):
            batches.extend([(False,slots[j:j+12]),(True,old[j:j+12])])
        rng.shuffle(batches)
        passes.append(batches)
    return passes


def refit(mode, seed, arm, trace, info, state, old, new, menu, plan, destination, index):
    torch.manual_seed(seed)
    model = web.MODELS[mode]({**menu,'context':info['context']},info['roles'])
    model.load_state_dict(state,strict=True)
    model = model.cuda()
    model.words.requires_grad_(False)
    model.lexical.requires_grad_(False)
    opt = torch.optim.AdamW((p for p in model.parameters() if p.requires_grad),lr=.00015)
    log = []
    t0 = time.monotonic()
    for epoch, batches in enumerate(plan):
        n = n_new = 0
        total = 0.
        model.train()
        for rehearse, idx in batches:
            if rehearse:
                batch = old.batch(idx)
            else:
                batch = new.batch(idx if arm == 'full' else idx | 1)
                n_new += len(batch[-1])
            count = len(batch[-1])
            opt.zero_grad(set_to_none=True)
            with torch.autocast('cuda',dtype=torch.bfloat16):
                val = web.loss(model,batch,torch.ones(count,device='cuda'))
            assert torch.isfinite(val)
            if not trace['smoke']:
                val.backward()
                torch.nn.utils.clip_grad_norm_(model.parameters(),1.,error_if_nonfinite=True)
                opt.step()
            n += count
            total += float(val.detach())*count
        assert n_new == 2*len(new.actions)
        log.append(dict(epoch=epoch+1, decisions=n, new=n_new, steps=len(batches), loss=total/n,
                        seconds=time.monotonic()-t0))
        print(mode,arm,seed,log[-1],flush=True)
    name = f'{mode}-input4-references32-{arm}-{seed}'
    archive = destination/f'{name}.zip'
    assert not archive.exists()
    params = dict(**trace, seed=seed, supervision=arm, arm='frozen', context=info['context'],
                  passes=len(plan), inputCondition='input4', lr=.00015)
    web.pack_weights(archive,{k:v.cpu() for k,v in model.state_dict().items()},
                     dict(mode=mode,dataset=info['dataset'],variant='twice',roles=info['roles'],
                          context=info['context'],simulation=params))
    meta, weights = web.unpack(archive)
    assert meta['simulation'] == params and set(state) == set(weights)
    assert all(torch.isfinite(t).all() for t in weights.values())
    patch = save(archive,index/'delta'/archive.name)
    write(index/f'{name}.json',dict(name=name,mode=mode,params=params,log=log,
                                    sha256=sha(archive),delta=patch))
    return [(r['decisions'],r['new'],r['steps']) for r in log]


def run(mode,seed,smoke_dir=None):
    assert mode in ('toolVSS','wireVSS') and seed in (731,732,733)
    torch.set_num_threads(2)
    assert not smoke_dir or smoke_dir.startswith('references32-smoke-')
    destination = root/'runs'/smoke_dir if smoke_dir else work
    index = destination/'dryrun' if smoke_dir else ledger
    index.mkdir(parents=True,exist_ok=True)
    source = parent(mode)
    info, state = web.unpack(source)
    assert info['mode'] == mode and info['simulation']['inputCondition'] == 'input4'
    old, base, mask = web.data(root/'runs/exchanges-v1/input4',info)
    new, meta, _ = web.data(destination/'input4',info)
    assert bool(smoke_dir) == meta['smoke']
    assert meta['pack'] == sha(destination/'input4.npz')
    assert meta['data'] == sha(destination/'sources.json')
    assert meta['encoder'] == sha(here/'encode.mjs')
    assert base['trace'] == info['simulation']['trace'] and base['menu'] == meta['menu']
    assert 2*meta['rows'] == len(new.actions) and len(old.actions) == 9822
    confirmed = np.flatnonzero(np.minimum.reduceat(mask,old.before)>0)
    plan = schedule(seed,new,confirmed)
    if smoke_dir:
        plan = plan[:1]
    batches = [[[int(old_row),ids.tolist()] for old_row,ids in epoch] for epoch in plan]
    checksum = web.sha(batches)
    write(index/f'{mode}-{seed}-schedule.json',batches)
    shared = dict(source=sha(source), schedule=checksum, menu=info['dataset'], branches=meta['rows'],
                  data=meta['data'], newTrace=meta['trace'], parentTrace=base['trace'],
                  complete=len(confirmed), smoke=meta['smoke'])
    counts = [refit(mode,seed,arm,shared,info,state,old,new,base['menu'],plan,destination,index)
              for arm in ('follow','full')]
    assert counts[0] == counts[1]
    print(mode,seed,'matched',counts[0])


if __name__ == '__main__':
    run(sys.argv[1],int(sys.argv[2]),*sys.argv[3:])
