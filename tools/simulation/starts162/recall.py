"""recall.py WEIGHTS.zip ROWS_PER_PACK PACK...: were the training rows learned?
Every decision is judged with the right steps before it. An exchange counts when all its decisions are right,
which is when the model, left alone, repeats the taught calls. CPU, development rows only."""
import importlib.util, json, sys
from collections import Counter
from pathlib import Path
import numpy as np, torch
here = Path(__file__).resolve().parent; sys.path[:0] = [str(here.parent)]
def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
f = load('mass', here.parent/'mass38/train.py').f; fit = load('starts', here/'fit.py')
torch.set_num_threads(6)
source, count, folders = Path(sys.argv[1]), int(sys.argv[2]), [Path(p) for p in sys.argv[3:]]
info, state = f.unpack(source)
state = {k: v for k, v in state.items() if k not in ('current.weight', 'gain.weight')}
agree = info['simulation'].get('agreement'); place = {r: i+1 for i, r in enumerate(info['roles'])}
model = None; T = {}; rng = np.random.default_rng(5)
def tally(key, ok): t = T.setdefault(key, [0, 0]); t[0] += int(ok); t[1] += 1
for folder in folders:
    meta = json.loads((folder/'input4.json').read_bytes()); menu = meta['menu']
    rows = [json.loads(l) for l in (folder/'input4.jsonl').open()]
    plain = {**info, 'roles': [r for r in info['roles'] if r < 2**32]}
    b, _, _ = f.data(folder/'input4', plain)
    b.device = 'cpu'
    if model is None:
        model = f.MODELS['wireVSS']({**menu, 'context': info['context']}, info['roles'])
        model.enable_argument_context(prefix=True); model.load_state_dict(state, strict=True); model.eval()
    relation = fit.relations_for(folder, place) if agree else None
    ids = np.sort(rng.permutation(len(b.actions))[:count])
    for j in range(0, len(ids), 12):
        part = ids[j:j+12]; batch = b.batch(part)
        batch = [x.cpu() if torch.is_tensor(x) else tuple(y.cpu() if torch.is_tensor(y) else y for y in x) if isinstance(x, tuple) else x for x in batch]
        a = np.repeat(np.arange(len(part)), b.actions[part])
        if relation: batch = list(relation.attach('x', part, a, tuple(batch)))
        enc, inp, types, pos, y = batch
        with torch.no_grad(): ops, slots = model(model.embed(*enc), inp, types, pos, y[:, 1], y[:, 2], previous=y[:, 3:-1])
        op_ok = ops.argmax(-1) == y[:, 2]
        arg_ok = ((slots.argmax(-1) == y[:, 3:]) | (y[:, 3:] < 0)).all(1)
        good = (op_ok & arg_ok).numpy()
        for r in range(len(part)):
            m = np.flatnonzero(a == r); kind = 'part' if '-p' in rows[part[r]]['id'].split('-', 2)[-1] else 'whole'
            tally('exchange, all steps right', good[m].all()); tally('exchange, '+kind, good[m].all())
            tally('first step: which tool', bool(op_ok[m[0]]))
        for r in range(len(part)):
            m = np.flatnonzero(a == r); names = [menu['ops'][k] or 'STOP' for k in y[m, 2]]
            nodes = [int(y[i, 3]) for i, n in zip(m, names) if n == 'tool.draw-node']
            arrows = [tuple(y[i, 3:5].tolist()) for i, n in zip(m, names) if n == 'tool.draw-arrow']
            u = v = 0
            for i, n in zip(m, names):
                if n == 'tool.draw-node':
                    p = int(slots[i, 0].argmax())
                    if p != nodes[u]: tally('wrong name: '+('a later one (other order)' if p in nodes[u+1:] else 'already created' if p in nodes[:u] else 'not a wanted name'), True); tally('wrong name in place %d' % min(u+1, 5), True)
                    u += 1
                if n == 'tool.draw-arrow':
                    q = tuple(slots[i, :2].argmax(-1).tolist())
                    if q != arrows[v]: tally('wrong arrow: '+('a later one (other order)' if q in arrows[v+1:] else 'already drawn' if q in arrows[:v] else 'reversed' if q[::-1] == arrows[v] else 'from right, to wrong' if q[0] == arrows[v][0] else 'to right, from wrong' if q[1] == arrows[v][1] else 'both wrong'), True)
                    v += 1
        for r in range(len(y)):
            name = (menu['ops'][y[r, 2]] or 'STOP').replace('tool.', ''); tally('tool '+name, bool(op_ok[r]))
            if name != 'STOP' and op_ok[r]: tally('arguments '+name, bool(arg_ok[r]))
print(source.name)
for k, (n, t) in sorted(T.items()): print(k.ljust(34), str(n).rjust(6), '/', str(t).ljust(6), '%.0f%%' % (100*n/t))
