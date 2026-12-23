"""Fit the E2 component ownership experiment on active training rows only."""
import argparse
from collections import Counter, defaultdict
import gzip
from hashlib import sha256
import json
from pathlib import Path

import numpy as np
import torch
from torch import nn

here = Path(__file__).resolve().parent
root = here.parents[2]
parser = argparse.ArgumentParser()
parser.add_argument('folder', type=Path)
work = parser.parse_args().folder.resolve()
assert work.is_relative_to(root/'runs/isolate107') and work.name != 'isolate107'
out = work/'fit'
digest = lambda p: sha256(p.read_bytes()).hexdigest()
dump = lambda v: json.dumps(v, ensure_ascii=False, allow_nan=False, separators=(',', ':'))
meta = json.loads((work/'inputs.json').read_bytes())
assert meta['version'] == 'isolate107.v1' and meta['stage'] == 'blend86' and meta['split'] == 'train'
assert meta['rows'] == 217041 and meta['schedule'] == digest(root/'tests/lineage/simulation/blend86/schedule.json')
for name, checksum in meta['files'].items():
    assert digest(root/name) == checksum, name
assert digest(work/'records.jsonl.gz') == meta['records']
assert not out.exists()
seed, epochs, batch = 731, 16, 1024
torch.set_num_threads(1)
torch.use_deterministic_algorithms(True)


def rows():
    with gzip.open(work/'records.jsonl.gz', 'rb') as stream:
        yield from map(json.loads, stream)


families = Counter()
folds = {}
keys = set()
seen = set()
for r in rows():
    uid = (r['serial'], r['row'])
    assert uid not in seen
    seen.add(uid)
    parent = r['parent']
    fold = int(sha256(parent.encode()).hexdigest()[:8], 16) % 5
    assert r['fold'] == folds.setdefault(parent, fold) == fold
    assert len(r['entries']) >= 2
    targets = {v[2] for v in r['bindings']}
    assert {j for j, v in enumerate(r['entries']) if v['y']} == targets
    assert all(v['n'] > 0 and v['y'] in (0, 1) for v in r['entries'])
    families[parent] += len(r['entries'])
    if fold:
        for v in r['entries']:
            keys.update(v['x'])
assert len(families) == meta['families']
assert len(seen) == sum(meta['counts'].get(k, 0) for k in ('oneOwner','severalOwners','noOwner'))
columns = {k:i for i,k in enumerate(sorted(keys))}
features = np.zeros((families.total(), len(columns)), np.float32)
targets, hold, scales, held = [], [], [], []
for r in rows():
    if r['fold'] == 0:
        held.append((r['serial'], r['row'], len(r['entries']), r['type'], r['status']))
    for v in r['entries']:
        for key,n in v['x'].items():
            if key in columns:
                features[len(hold),columns[key]] = n
        targets.append(v['y'])
        hold.append(r['fold'] == 0)
        scales.append(1/families[r['parent']])
x = torch.from_numpy(np.log1p(features))
y = torch.tensor(targets, dtype=torch.long)
test = np.flatnonzero(hold)
train = np.flatnonzero(~np.array(hold))
assert len(train) and len(test) and len(set(y[train].tolist())) == 2
weight = torch.tensor(scales,dtype=torch.float32)
weight /= weight[train].mean()
print('components',len(train),len(test),'features',len(columns),'families',len(families),flush=True)


def report(z):
    losses = nn.functional.cross_entropy(z, y[test], reduction='none')
    chosen = z.argmax(1)
    return dict(familyLoss=float(torch.dot(losses,weight[test])/weight[test].sum()),
                correct=int((chosen == y[test]).sum()),total=len(test),
                missed=int(((chosen == 0) & (y[test] == 1)).sum()),
                extra=int(((chosen == 1) & (y[test] == 0)).sum()))


def fit(width):
    torch.manual_seed(seed)
    order = np.random.default_rng(seed)
    model = (nn.Sequential(nn.Linear(x.size(1),width),nn.Tanh(),nn.Linear(width,2)) if width
             else nn.Sequential(nn.Linear(x.size(1),2)))
    opt = torch.optim.AdamW(model.parameters(),lr=0.005)
    curve = []
    for _ in range(epochs):
        sample = order.permutation(train)
        for a in range(0,len(sample),batch):
            k = sample[a:a+batch]
            loss = nn.functional.cross_entropy(model(x[k]),y[k],reduction='none')
            opt.zero_grad(set_to_none=True)
            torch.mean(loss*weight[k]).backward()
            opt.step()
        with torch.no_grad():
            logits = model(x[test])
            curve.append(report(logits))
    layers = [dict(w=l.weight.tolist(),b=l.bias.tolist()) for l in model if isinstance(l,nn.Linear)]
    return dict(hidden=width,curve=curve),layers,logits


reports, logits, layers = {}, {}, {}
for name, width in [('linear',0),('tanh',24)]:
    reports[name],layers[name],logits[name] = fit(width)
    print(name,reports[name]['curve'][-1],flush=True)
choice = min(reports,key=lambda k:reports[k]['curve'][-1]['familyLoss'])
weights = dict(version=meta['version'],source=digest(work/'inputs.json'),name=choice,
               features=list(columns),layers=layers[choice])
out.mkdir()
(out/'weights.json').write_text(dump(weights)+'\n')
with (out/'held.jsonl.gz').open('xb') as raw, gzip.GzipFile(fileobj=raw,mode='wb',mtime=0) as f:
    n = 0
    for serial,row,length,kind,status in held:
        item = dict(serial=serial,row=row,type=kind,status=status,
                    logits={name:values[n:n+length].tolist() for name,values in logits.items()})
        f.write((dump(item)+'\n').encode())
        n += length
    assert n == len(test)
result = dict(version=meta['version'],source=weights['source'],trainer=digest(Path(__file__)),
              train=len(train),held=len(test),trainFamilies=sum(k!=0 for k in folds.values()),
              heldFamilies=sum(k==0 for k in folds.values()),messages=len(seen),heldMessages=len(held),
              trainPositive=int(y[train].sum()),heldPositive=int(y[test].sum()),
              seed=seed,epochs=epochs,batch=batch,threads=torch.get_num_threads(),
              reports=reports,choice=choice,scores=digest(out/'held.jsonl.gz'),weights=digest(out/'weights.json'))
(out/'fit.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
print('selected',choice,result['weights'],flush=True)
