"""Train paired role projections after replay of verified backward diagrams."""
from base64 import b64encode
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import random
import json
import sys
import time
import numpy as np
import torch

from prepare import here, out, dump
from assemble import parent, digest, assemble
from binding import Channels, Objective
from fit import Batches, unpack
from train import MODELS
from common.training.export import packed


def read(path):
    return json.loads(path.read_bytes())


def read_training(condition, folder=out):
    prefix = folder/condition
    meta = read(prefix.with_suffix('.json'))
    assert meta['input'] == condition and digest(prefix.with_suffix('.jsonl')) == meta['trace']
    records = list(map(json.loads,prefix.with_suffix('.jsonl').read_bytes().splitlines()))
    with np.load(prefix.with_suffix('.npz'),allow_pickle=False) as data:
        arrays = dict(data)
    assert len(records) == len(arrays['lens']) == meta['rows']
    assert len(arrays['gold']) == meta['decisions'] and not np.any(arrays['dev'])
    return meta, records, arrays


@torch.no_grad()
def collect(mode, condition, meta, records, arrays):
    path = parent(mode,condition)
    menu = meta['menu']
    info, weights = unpack(path)
    assert digest(path) == read(path.with_suffix('.json'))['sha256']
    assert menu['dataset'] == info['dataset'] and info['simulation']['inputCondition'] == condition
    # Match JS graph message roles, including the zero fallback for unseen codes.
    batches = Batches(menu,arrays,'cpu',1)
    role_codes = {r:i+1 for i,r in enumerate(info['roles'])}
    remap = np.array([0]+[role_codes.get(r,0) for r in batches.roles], dtype=np.int32)
    batches.edges[:,1] = remap[batches.edges[:,1]]
    model = MODELS[mode]({**menu,'context':info['context']},info['roles'])
    model.load_state_dict(weights, strict=True)
    model.eval()
    channels = Channels(arrays)
    groups = defaultdict(list)
    constants = menu['constants']
    for t,row in enumerate(records):
        if not row['candidates']:
            continue
        encoding,inputs,types,batch,labels = batches.batch(np.array([t]))
        pos = int(row['prefix'])
        assert len(labels) == pos+2 and labels[-1,2] == 0
        op, step = int(labels[pos,2]), int(labels[pos,1])
        assert op == row['operation'] and step == row['step']
        _,scores = model(model.embed(*encoding),inputs,types,batch,labels[:,1],labels[:,2])
        begin = batches.starts[t]
        ids = [*range(1,constants+1),*batches.wire[begin:begin+batches.lens[t]].tolist()]
        query = channels.query(ids,constants+int(arrays['memory'][t]),constants+int(labels[0,1]))
        assert sha256(packed(query)).hexdigest() == row['query']
        for candidate in row['candidates']:
            slot, good = candidate['slot'],candidate['good']
            assert good == labels[pos,3+slot]
            indices = [good] + [c['bad'] for c in candidate['others']]
            assert len(indices) == len(set(indices)) > 1
            assert all(j < constants+step and menu['domain'][op][slot][types[0,j]] for j in indices)
            points = {j:float(scores[pos,slot,j]) for j in indices}
            assert all(np.isfinite(x) and x > -1e4 for x in points.values())
            captures = {j:channels.values(ids[j]) for j in indices}
            groups[row['parent']].append(dict(turn=t,id=row['id'],step=step,op=op,slot=slot,
                    query=query,values=captures,points=points,good=good,others=indices[1:]))
    assert sum(map(len,groups.values())) == meta['arguments']
    assert len(groups)>0, 'No conflicting legal training effects'
    channels.values.cache_clear()
    return info,groups


def fit(mode, condition, info, meta, groups, seed, folder=out):
    ids = sorted(groups)
    draw = random.Random(seed).choices(ids,k=len(ids))
    rng = random.Random(seed)
    # One rival under each arm for exactly the same parent draw and target slots.
    samples = []
    for parent_id in draw:
        for r in groups[parent_id]:
            others = r['others']
            samples.append((parent_id,r,rng.choice(others),max(others,key=r['points'].get)))
    assert len(samples)
    for treatment in ['random','contrast']:
        start = time.perf_counter()
        objective = Objective()
        name = f'{mode}-{condition}-{treatment}-{seed}'
        trace = folder/(name+'.jsonl')
        with trace.open('x') as log:
            for parent_id,r,uniform,hard in samples:
                bad = uniform if treatment=='random' else hard
                good = r['good']
                values,points = r['values'],r['points']
                gap = points[good]-points[bad]
                objective.add(r['query'], values[good], values[bad],gap,r['turn'],r['step'],
                              r['op'],r['slot'],good,bad)
                entry = dict(parent=parent_id,id=r['id'],step=r['step'],slot=r['slot'],op=r['op'],
                             good=good,bad=bad,available=len(r['others']),
                             margin=gap,uniform=uniform,hard=hard)
                log.write(packed(entry).decode()+'\n')
        vector,stats = objective.fit()
        checks = objective.examples
        assert len(checks)
        prior = info['simulation']
        params = dict(arm=prior['arm'],corpus='fit31',context=info['context'],source=digest(parent(mode,condition)),
                      menu=info['dataset'], seed=seed, inputCondition=condition, projection=treatment,
                      parentSeed=prior['seed'],accepted=meta['accepted'], trace=meta['trace'],
                      trainScript=digest(Path(__file__)),pairs=digest(trace),draw=sha256(packed(draw)).hexdigest(),
                      trainer=torch.__version__)
        stats.update(parentCount=len(ids),distinctDrawn=len(set(draw)),sameRival=sum(a==b for _,_,a,b in samples),
                     singleton=sum(len(r['others'])==1 for _,r,_,_ in samples))
        data = dict(mode=mode,params=params,log=stats,parity=checks,
                    binding=dict(coordinates=list(objective.keys),
                                 float32le=b64encode(vector.numpy().astype('<f4').tobytes()).decode()))
        data['sha256'] = assemble(data,folder/(name+'.zip'))
        dump(folder/(name+'.json'),data)
        print(name,stats['pairs'],stats['before'],stats['after'],time.perf_counter()-start,flush=True)


def run(mode,condition,folder=out):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    meta, records, arrays = read_training(condition,folder)
    info, groups = collect(mode,condition,meta,records,arrays)
    for seed in (731,732,733):
        fit(mode,condition,info,meta,groups,seed,folder)


if __name__ == '__main__':
    run(*sys.argv[1:])
