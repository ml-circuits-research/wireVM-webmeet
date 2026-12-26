"""links.py PACK ROWS ARM.pt...: can a wire still tell whom it is linked with, once the links are added to its vector?
For every link of a request the vector of the wire is unbound with the kind of the link and compared with the wires of that request; it counts as
right when the nearest is the one linked. `exact` does the same with nothing learned, 1,024 numbers and fixed codes of plus and minus one. The
reader is a matrix fitted on half of the requests, so that a trained policy is not judged by a reader worse than its own. On the processor."""
import json, sys
from pathlib import Path
import numpy as np, torch
here = Path(__file__).resolve().parent; root = here.parents[2]; sys.path[:0] = [str(root/'models'), str(root/'tools/simulation')]
from common.training.batches import Batches
torch.set_num_threads(4); torch.manual_seed(5); pack, count, arms = Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3:]
menu = json.loads((pack/'input4.json').read_text())['menu']; S = menu['constants']
with np.load(pack/'input4.npz', allow_pickle=False) as z: arrays = {k: z[k] for k in z.files if k not in ('atoms', 'memory')}
b = Batches(menu, arrays, 'cpu', 12); rows = np.sort(np.random.default_rng(5).permutation(len(b.actions))[:count])
import zipfile
with zipfile.ZipFile(root/'models/wireVSS/weights/starting/wireVSS-mass38-repair112-731-joint.zip') as z: own = [r for r in json.loads(z.read('manifest.json'))['roles'] if r < 2**32]
place = {r: i+1 for i, r in enumerate(own)}; codes = torch.tensor([0]+[place.get(int(r), 0) for r in b.roles])
data = []
for k in range(0, len(rows), 4):
    enc, (ids, graph), types, a, y = b.batch(rows[k:k+4]); last = [int((a == i).nonzero()[y[a == i, 1].argmax()]) for i in range(int(a.max())+1)]
    width = S+ids.shape[1]; src, dest, role = graph[:3]
    for i, t in enumerate(last):
        on = (src//width == t); s, d, r = src[on] % width-S, dest[on] % width-S, codes[role[on]]; keep = (s >= 0) & (d >= 0) & (r > 0); n = int(y[t, 1])
        data.append((enc[0][ids[i]].float(), enc[-1][ids[i]].float().clamp_min(1), ids[i], s[keep], d[keep], r[keep], n))
def study(name, base_of, message, passes, plainly=False):
    got = []; norm = []
    for vectors, sizes, ids, s, d, r, n in data:
        base = base_of(vectors, sizes); state = base
        for _ in range(passes):
            delta = torch.zeros_like(base); delta.index_add_(0, s, state[d]*message[2*r]); delta.index_add_(0, d, state[s]*message[2*r+1]); state = base+delta
        norm.append((delta.norm(dim=1)/base.norm(dim=1))[:n]); many = torch.bincount(torch.cat((s, d)), minlength=len(base))
        got.append((state[s]*message[2*r], base[d], s, many[s], ids[d], ids[:n], base[:n]))
    half = len(got)//2; X, Y = torch.cat([g[0] for g in got[:half]]), torch.cat([g[1] for g in got[:half]]); mx, my = X.mean(0), Y.mean(0); C = (X-mx).T @ (X-mx)
    if plainly: mx, my = 0*mx, my
    W = torch.eye(len(C)) if plainly else torch.linalg.solve(C+C.diagonal().mean()*.03*torch.eye(len(C)), (X-mx).T @ (Y-my)); right, links = [], []; at = 0
    for x, _, _, many, gold, ids, base in got[half:]:
        said, seen = (x-x.mean(0)*0-mx) @ W, base-(base.mean(0) if plainly else my); like = torch.nn.functional.normalize(said, dim=1) @ torch.nn.functional.normalize(seen, dim=1).T
        right.append(ids[like.argmax(1)] == gold); links.append(many)
    right, links = torch.cat(right).float(), torch.cat(links); share = lambda m: round(100*float(right[m].mean())) if m.any() else None
    print(name.ljust(34), 'all', share(links > 0), ' 1-2 links', share(links <= 2), ' 3-5', share((links > 2) & (links <= 5)), ' 6 or more', share(links > 5), '  what the links add, against the wire itself:', [round(float(q), 1) for q in torch.cat(norm).quantile(torch.tensor([.1, .5, .9]))], flush=True)
links = torch.cat([torch.bincount(torch.cat((s, d))) for _, _, _, s, d, _, _ in data]); print('requests', len(data), 'links of a wire, half, nine tenths, most', links[links > 0].float().quantile(torch.tensor([.5, .9, 1])).tolist())
atoms = torch.randint(0, 2, (2*(len(own)+1), menu['dim'])).float()*2-1; plain = lambda v, n: v/n.sqrt()[:, None]
for passes in (1, 2): study(f'exact, only unbound, {passes} pass', plain, atoms, passes, True)
whole = {}
def single(v, n):
    # The wire as one code of its own: any difference makes another code, as BIND between its parts does.
    return torch.stack([whole.setdefault(row.numpy().tobytes(), torch.randint(0, 2, (menu['dim'],)).float()*2-1) for row in v])
for passes in (1, 2): study(f'one code a wire, unbound, {passes} pass', single, atoms, passes, True)
for arm in arms:
    w = {k: v.float() for k, v in torch.load(arm, map_location='cpu').items()}; base = lambda v, n: torch.nn.functional.layer_norm((v/n.sqrt()[:, None]) @ w['bundle.weight'].T, (192,), w['start.weight'], w['start.bias'])
    for passes in (1, 2): study(f'{Path(arm).stem}, 192 numbers, {passes} pass', base, w['messages.weight'], passes)
