"""Separate family-weighted SOP gate. CPU training only via pworker."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import gzip
import json
import numpy as np
import torch
from torch import nn

here = Path(__file__).resolve().parent
root = here.parents[2]
work = root/'runs/goal98'
logs = root/'tests/lineage/simulation/goal98'
read = lambda p: json.loads(p.read_bytes())
digest = lambda p: sha256(p.read_bytes()).hexdigest()
meta = read(logs/'inputs.json')
for name, token in meta['files'].items():
    assert digest(root/name) == token, name
assert digest(work/'rows.jsonl.gz') == meta['raw']
for name in ('weights.json', 'fit.json', 'held.jsonl.gz'):
    assert not (logs/name).exists()
seed, epochs, batch = 731, 16, 1024


def rows():
    seen = set()
    with gzip.open(work/'rows.jsonl.gz','rt') as stream:
        for r in map(json.loads,stream):
            episode = r['episode']
            assert episode not in seen
            seen.add(episode)
            key = int(sha256(r['parent'].encode()).hexdigest()[:8], 16) % 5
            assert r['fold'] == key
            for j, (x,y,use) in enumerate(zip(r['pairs'],r['labels'],r['mask'], strict=True)):
                assert (y is None and not use) or (y in (0,1) and use == 1)
                yield episode, j, r['parent'], key, y, x, r['source'], all(r['mask'])


families = Counter()
hidden = Counter()
columns = set()
for _, _, parent, fold, y, x, source, _ in rows():
    if y is None:
        hidden[source] += 1
        continue
    families[parent] += 1
    if fold:
        columns.update(x)
columns = {k:i for i,k in enumerate(sorted(columns))}
features = np.zeros((families.total(),len(columns)),np.float32)
targets, hold, scales, ids = [], [], [], []
for episode, j, parent, fold, y, item, source, complete in rows():
    if y is None:
        continue
    for key, value in item.items():
        if key in columns:
            features[len(ids),columns[key]] = value
    targets.append(y)
    hold.append(fold == 0)
    scales.append(1/families[parent])
    ids.append((episode,j,parent,source,complete))
assert len(families) == meta['families'] and len({r[0] for r in ids}) == meta['examples']
x = torch.from_numpy(np.log1p(features))
y = torch.tensor(targets,dtype=torch.long)
test = np.flatnonzero(hold)
train = np.flatnonzero(~np.array(hold))
assert not {ids[i][2] for i in train}.intersection(ids[i][2] for i in test)
weight = torch.tensor(scales,dtype=torch.float32)
weight /= weight[train].mean()
print('boundaries',len(train),len(test),'features',len(columns),'hidden',hidden,flush=True)


def score(z, source=None):
    pos = np.array([k for k,i in enumerate(test) if source is None or ids[i][3] == source], dtype=int)
    select = test[pos]
    if not len(select):
        return dict(n=0)
    losses = nn.functional.cross_entropy(z[pos],y[select],reduction='none')
    ok = z[pos].argmax(1) == y[select]
    full = {ids[i][0] for i in select if ids[i][4]}
    partial = {ids[i][0] for i in select if not ids[i][4]}
    problems = {ids[i][0] for i,good in zip(select,ok.tolist()) if not good}
    return dict(n=len(select), exactMessages=len(full-problems), messages=len(full), uncertainMessages=len(partial),
                familyLoss=float(torch.dot(losses,weight[select])/weight[select].sum()),correct=int(ok.sum()),
                missed=int(((y[select]==1)&~ok).sum()), extra=int(((y[select]==0)&~ok).sum()),
                correctSplit=int(((y[select]==1)&ok).sum()),correctKeep=int(((y[select]==0)&ok).sum()))


def fit(width):
    torch.manual_seed(seed)
    order = np.random.default_rng(seed)
    model = nn.Sequential(nn.Linear(len(columns),width),nn.Tanh(),nn.Linear(width,2)) if width else nn.Sequential(nn.Linear(len(columns),2))
    opt = torch.optim.AdamW(model.parameters(),lr=0.005)
    curve = []
    for epoch in range(epochs):
        sample = order.permutation(train)
        for a in range(0,len(sample),batch):
            k = sample[a:a+batch]
            loss = nn.functional.cross_entropy(model(x[k]),y[k],reduction='none')
            opt.zero_grad(set_to_none=True)
            torch.mean(loss*weight[k]).backward()
            opt.step()
        with torch.no_grad():
            z = model(x[test])
            curve.append(score(z))
    layers = [dict(w=l.weight.tolist(),b=l.bias.tolist()) for l in model if isinstance(l,nn.Linear)]
    cohorts = {k:score(z,k) for k in sorted({r[3] for r in ids})}
    return dict(hidden=width,curve=curve,cohorts=cohorts),layers,z


reports, logits, layers = {}, {}, {}
for name, width in [('linear',0),('tanh',24)]:
    reports[name],layers[name],logits[name] = fit(width)
    print(name,reports[name]['curve'][-1],flush=True)
chosen = min(reports,key=lambda k:reports[k]['curve'][-1]['familyLoss'])
model = dict(name=chosen, features=list(columns),layers=layers[chosen],source=digest(logs/'inputs.json'))
(logs/'weights.json').write_text(json.dumps(model,separators=(',',':'))+'\n')
output = []
for i,k in enumerate(test):
    episode, j, parent, source, complete = ids[k]
    item = dict(episode=episode,index=j,parent=parent,split=int(y[k]),cohort=source,complete=complete,
                logits={name:z[i].tolist() for name,z in logits.items()})
    output.append(json.dumps(item,separators=(',',':'))+'\n')
(logs/'held.jsonl.gz').write_bytes(gzip.compress(''.join(output).encode(),mtime=0))
summary = dict(method=digest(Path(__file__)),registration=digest(here/'README.md'),
               inputs=model['source'],training=len(train),internal=len(test),seed=seed,passes=epochs,
               batch=batch,masked=hidden,reports=reports,choice=chosen,
               scores=digest(logs/'held.jsonl.gz'),weights=digest(logs/'weights.json'))
(logs/'fit.json').write_text(json.dumps(summary,indent=2)+'\n')
print('chosen',chosen)
