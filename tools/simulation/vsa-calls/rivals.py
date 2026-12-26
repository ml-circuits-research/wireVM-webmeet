"""rivals.py PACK [ROWS] [WAY]: how alike the code of the wire that a taught call points at and the nearest other wire the schema allows there.
1 is the same code, 0 as far as two random ones. Nothing is learned; runs on the processor."""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np, torch
from torch import nn
here = Path(__file__).resolve().parent; sys.path[:0] = [str(here.parents[2]/'models')]
from common.training.batches import Batches
torch.set_num_threads(3); pack, count, way = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 300, sys.argv[3] if len(sys.argv) > 3 else 'linked'
body = re.search(r'^class Calls.*?(?=^class Bound)', (here/'arms.py').read_text(), re.S | re.M)[0]; menu = json.loads((pack/'input4.json').read_text())['menu']
with np.load(pack/'input4.npz', allow_pickle=False) as z: arrays = {k: z[k] for k in z.files if k not in ('atoms', 'memory')}
b = Batches(menu, arrays, 'cpu', 12);
if way == 'tied':
    make = dict(np=np, torch=torch, menu=menu); exec(re.search(r'^def atoms_of.*?(?=^if way|^keyed)', (here/'arms.py').read_text(), re.S | re.M)[0], make)
    with np.load(pack/'input4.npz') as z: b.vectors = torch.cat((b.vectors, make['tied'](z['atoms'], b.sizes, 'cpu')), 1)
S = menu['constants']; rows = np.random.default_rng(5).permutation(len(b.actions))[:count]; domain = torch.tensor(menu['domain'], dtype=torch.bool)
scope = dict(nn=nn, torch=torch, np=np, json=json, subprocess=subprocess, menu=menu, way=way, here=here, middle='bound', FROM=192); exec(body, scope); calls = scope['Calls'](len(b.roles)); found = {}
for k in range(0, len(rows), 8):
    enc, inp, types, a, y = b.batch(np.sort(rows[k:k+8])); code = calls.codes(enc, inp[0], S, a, inp[1])/calls.D**.5; at = torch.arange(len(y))[:, None]; gold = y[:, 3:].clamp_min(0)
    ok = domain[y[:, 2]].gather(2, types[a, None, :].expand(-1, domain.shape[1], -1).long()) & (torch.arange(types.shape[1])[None, None] < S+y[:, 1, None, None])
    like = torch.bmm(code[at, gold], code.transpose(1, 2)).masked_fill(~ok, -1).scatter(2, gold[..., None], -1).max(2).values
    for i, j in (y[:, 3:] >= 0).nonzero().tolist(): found.setdefault('a fixed value of the menu' if gold[i, j] < S else f'a wire of class {int(types[a[i], gold[i, j]])}', []).append(float(like[i, j]))
for name, v in sorted(found.items(), key=lambda t: -len(t[1])): print(name.ljust(28), str(len(v)).rjust(5), 'the nearest other one, tenth, half, nine tenths:', [round(float(x), 2) for x in np.quantile(v, (.1, .5, .9))])
