"""One references32 full-policy continuation with matched rehearsal and row allocation."""
from pathlib import Path
import sys

import numpy as np
import torch

from prepare34 import out, ledger, write, ROOT
from delta import parent, read, sha
from refit32 import refit, web, schedule


def main(mode,allocation,seed):
    assert mode in ('toolVSS','wireVSS') and allocation in ('repeat','explicit')
    assert seed in (731,732,733)
    torch.set_num_threads(2)
    source = parent(mode)
    info, state = web.unpack(source)
    assert info['mode'] == mode and info['simulation']['inputCondition'] == 'input4'
    old, base, mask = web.data(ROOT/'runs/exchanges-v1/input4',info)
    data, meta, _ = web.data(out/'input4',info)
    assignment = read(out/'sources.json')
    assert not assignment['smoke'] and not meta['smoke']
    assert meta['pack'] == sha(out/'input4.npz') and meta['data'] == sha(out/'sources.json')
    assert meta['encoder'] == sha(ROOT/'tools/simulation/fit31/encode.mjs')
    assert base['trace'] == info['simulation']['trace'] and base['menu'] == meta['menu']
    assert 2*meta['rows'] == len(data.actions) and len(old.actions) == 9822
    confirmed = np.flatnonzero(np.minimum.reduceat(mask,old.before)>0)
    plan = schedule(seed,data,confirmed)
    index = ledger/allocation/'parents'
    dest = out/allocation/'parents'
    for folder in (index,dest):
        folder.mkdir(parents=True,exist_ok=True)

    def rows(passes):
        return [[[int(old),idx.tolist()] for old,idx in epoch] for epoch in passes]
    paired = web.sha(rows(plan))
    if allocation == 'repeat':
        original = np.asarray(assignment['repeat'],dtype=np.int64)
        def repeat(idx):
            return 2*original[idx//2]+idx%2
        plan = [[(old,idx if old else repeat(idx)) for old,idx in epoch] for epoch in plan]
    actual = rows(plan)
    write(index/f'{mode}-{seed}-schedule.json',actual)
    trace = dict(study='references34',allocation=allocation,paired=paired,source=sha(source),
                 schedule=web.sha(actual),menu=info['dataset'],branches=meta['rows'],
                 data=meta['data'],newTrace=meta['trace'],parentTrace=base['trace'],
                 complete=len(confirmed),smoke=False)
    log = refit(mode,seed,'full',trace,info,state,old,data,base['menu'],plan,dest,index)
    name = f'{mode}-input4-references32-full-{seed}'
    with (dest/(name+'.json')).open('xb') as f:
        f.write((index/(name+'.json')).read_bytes())
    print(mode,allocation,seed,paired,log,flush=True)


if __name__ == '__main__':
    main(sys.argv[1],sys.argv[2],int(sys.argv[3]))
