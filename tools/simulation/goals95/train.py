"""Family-balanced separator over adjacent SOP components, trained through pworker."""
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
logs = root / 'tests/lineage/simulation/goals95'
control = logs.parent / 'boundary92'
matrix = root / 'runs/goals95/rows.jsonl.gz'
digest = lambda p: sha256(p.read_bytes()).hexdigest()
read = lambda p: json.loads(p.read_bytes())
meta = read(logs / 'inputs.json')
assert digest(matrix) == meta['raw']
for name, key in meta['files'].items():
    assert digest(root/name) == key, name
baseline = read(control/'fit.json')
assert digest(control/'held.jsonl.gz') == baseline['scores']
assert digest(control/'weights.json') == baseline['weights']
for name in ['fit.json', 'weights.json', 'held.jsonl.gz']:
    assert not (logs/name).exists()
seed, epochs, step = baseline['seed'], baseline['passes'], baseline['batch']
assert (seed, epochs, step) == (731, 16, 1024)
torch.set_num_threads(1)
torch.manual_seed(seed)
order = np.random.default_rng(seed)


def entries():
    with gzip.open(matrix, 'rt') as stream:
        for row in map(json.loads, stream):
            for idx, pair in enumerate(row['pairs']):
                yield (row['episode'], idx, row['parent']), row['fold'], int(row['label']=='split'), pair


names = read(control/'weights.json')['features']
columns = {name:i for i,name in enumerate(names)}
ids, held, labels, bags, first_seen = [], [], [], [], set()
n = baseline['training'] + baseline['internal']
shapes = np.zeros((n,len(names)), np.float32)
for k, (key, fold, label, pair) in enumerate(entries()):
    ids.append(key)
    held.append(fold == 0)
    labels.append(label)
    index = [pair['left'], pair['right']]
    bags.append(index)
    if fold:
        for part in index:
            first_seen.update(part)
    for name,count in pair['shape'].items():
        if name in columns:
            shapes[k,columns[name]] = count
assert len(ids) == n
groups = Counter(key[2] for key in ids)
test = np.flatnonzero(held)
train = np.flatnonzero(~np.array(held))
assert len(groups) == meta['families']
assert not {ids[k][2] for k in train}.intersection(ids[k][2] for k in test)
with gzip.open(control/'held.jsonl.gz') as f:
    previous = list(map(json.loads,f))
for i,row in zip(test,previous,strict=True):
    assert ids[i] == (row['episode'],row['index'],row['parent']) and row['split']==labels[i]
width = max(len(part) for row in bags for part in row)
terms = np.zeros((n,2,width), np.int32)
for i,row in enumerate(bags):
    for j,part in enumerate(row):
        terms[i,j,:len(part)] = [v if v in first_seen else 0 for v in part]
del bags
x = torch.from_numpy(np.log1p(shapes))
z = torch.from_numpy(terms)
y = torch.tensor(labels, dtype=torch.long)
scale = z.count_nonzero(-1).clamp_min(1).float().rsqrt()[...,None]
w = torch.tensor([1/groups[key[2]] for key in ids])
w /= w[train].mean()
emb = nn.Embedding(meta['bins'],12,padding_idx=0)
nn.init.zeros_(emb.weight)
net = nn.Sequential(nn.Linear(len(names)+24,24),nn.Tanh(),nn.Linear(24,2))
opt = torch.optim.AdamW([*net.parameters(),*emb.parameters()], lr=0.005)


def logits(k):
    # The two components share the embedding. Preserve which side came first.
    bag = emb(z[k]).sum(2)*scale[k]
    return net(torch.cat([x[k],bag.flatten(1)], dim=1))


def measure(scores):
    loss = nn.functional.cross_entropy(scores, y[test], reduction='none')
    flag = scores.argmax(1)
    bad = flag != y[test]
    missed = {ids[i][0] for i in test[bad.numpy()]}
    size = len({ids[i][0] for i in test})
    return dict(messages=size, exactMessages=size-len(missed), correct=int((~bad).sum()),
                missed=int((bad & (flag==0)).sum()), extra=int((bad & (flag==1)).sum()),
                familyLoss=float(torch.dot(loss,w[test])/w[test].sum()))


curve = []
for epoch in range(epochs):
    batch = order.permutation(train)
    for offset in range(0,len(batch),step):
        k = batch[offset:offset+step]
        opt.zero_grad(set_to_none=True)
        loss = nn.functional.cross_entropy(logits(k), y[k], reduction='none')
        (loss*w[k]).mean().backward()
        opt.step()
    with torch.no_grad():
        result = torch.cat([logits(test[i:i+step]) for i in range(0,len(test),step)])
        curve.append(measure(result))
    print(epoch+1, curve[-1], flush=True)

prior = torch.tensor([row['logits'][baseline['choice']] for row in previous])
comparison = measure(prior)
assert comparison['exactMessages'] == baseline['reports'][baseline['choice']]['curve'][-1]['exactMessages']
decide = 'goals95' if curve[-1]['familyLoss'] < comparison['familyLoss'] else 'boundary92'
layers = [dict(w=layer.weight.tolist(),b=layer.bias.tolist()) for layer in net if isinstance(layer,nn.Linear)]
values = {str(i):emb.weight[i].tolist() for i in sorted(first_seen)}
weights = dict(source=digest(logs/'inputs.json'), name='goals95', bins=meta['bins'], features=names,
               width=emb.embedding_dim, embedding=values, layers=layers)
with (logs/'weights.json').open('x') as f:
    json.dump(weights,f,separators=(',',':'))
    f.write('\n')
lines = (json.dumps(dict(episode=ids[k][0], index=ids[k][1], parent=ids[k][2], split=int(y[k]),
             logits=result[i].tolist()),separators=(',',':'))+'\n' for i,k in enumerate(test))
(logs/'held.jsonl.gz').write_bytes(gzip.compress(''.join(lines).encode(),mtime=0))
report = dict(seed=seed,passes=epochs,batch=step,training=len(train),internal=len(test),source=digest(logs/'inputs.json'),
              registration=digest(here/'README.md'),method=digest(here/'train.py'),prior=digest(control/'fit.json'),
              features=len(names),trainedBuckets=len(first_seen),weights=digest(logs/'weights.json'),
              scores=digest(logs/'held.jsonl.gz'),control=comparison,curve=curve,choice=decide)
with (logs/'fit.json').open('x') as f:
    json.dump(report,f,indent=2)
    f.write('\n')
print('Control',comparison,'preferred',decide)
