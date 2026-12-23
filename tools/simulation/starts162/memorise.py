"""Does a taught wording work with other names? Also reported: requests written differently from the trained ones.
usage: memorise.py OUT.json FOLDER COPIES SHARE SEED ROWS TEST [CODES.npz]      through pworker, one job at a time

FOLDER holds pack-*. COPIES: name versions trained per written request; the later versions are the test with other names. SHARE: eighths of the written requests trained on.
ROWS: 0 for all, or a number of rows drawn at random. TEST: first name version of the test with other names, 0 for COPIES. One written request in twelve is never trained on, in any run.
Every run starts from the public weights and stops when 97 of 100 trained rows are right, or after as many steps as rows.
A row is right when every step is right given the correct steps before it. No weights are kept.
wrongOtherNames lists, for each wrong row, every step as [position, tool, arguments, chosen tool, chosen arguments]."""
from collections import Counter, defaultdict
from pathlib import Path
import hashlib, importlib.util, json, os, sys, time
import numpy as np, torch
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
base = module('starts', here/'fit.py'); f = module('mass', here.parent/'mass38/train.py').f
runs = base.runs
out, folder = Path(sys.argv[1]), Path(sys.argv[2]).resolve()
copies, share, seed, limit, test = map(int, sys.argv[3:8])
codes = sys.argv[8] if len(sys.argv) > 8 else None
rate, most, every, enough = .00015, 12000, 1000, .97
if os.environ.get('SMOKE'): most, every = 40, 20
packs = sorted(str(p.relative_to(runs)) for p in folder.glob('pack-*') if p.is_dir())
assert not out.exists() and packs
torch.set_num_threads(2)
parent = runs/'repair112/wireVSS-mass38-repair112-731-joint.zip'
info, state = f.unpack(parent)
relation, _ = base.relations(info, state, packs, packs)
info, state = relation.info, relation.state

# The discovered code of each word in a syntax wire, kept apart by the slot it fills. The layer that reads it
# starts at zero, so the first answer is that of the public model.
groups = dict(verb=0, head=1, dependent=2, marker=3, conjunction=3, modifier=4, discourse=4, auxiliary=4, negation=4)
def seed32(t):
    h = 2166136261
    for c in t.encode(): h = ((h ^ c)*16777619) & 0xffffffff
    return h or 1
if codes:
    z = np.load(codes); table, known = z['codes'].astype(np.int16), {}
    for i, w in enumerate(z['words'].tolist()):
        for x in (w, w.capitalize(), w.upper()): known.setdefault(seed32('v'+x), i)
    slot = {seed32('r'+json.dumps(['syntax.'+t, k, 'str', n], separators=(',', ':'))): g
            for t in ('clause', 'nominal', 'relation', 'coordination') for k, g in groups.items() for n in range(12)}
def attach_codes(b, path):
    with np.load(path) as z: atoms, sizes = z['atoms'], z['sizes']
    owner = np.repeat(np.arange(len(sizes)), sizes); extra = np.zeros((len(sizes), 5, table.shape[1]), np.int16)
    for n in np.flatnonzero(np.isin(atoms[:, 0], np.array(list(slot), np.uint32))):
        w = known.get(int(atoms[n, 1]))
        if w is not None: extra[owner[n], slot[int(atoms[n, 0])]] += table[w]
    b.vectors = torch.cat((b.vectors, torch.from_numpy(extra.reshape(len(sizes), -1)).to(b.vectors.device)), 1)

sets, family, ids, copy = [], [], [], []
for name in packs:
    b, meta, _ = f.data(runs/name/'input4', info)
    rows = [json.loads(l) for l in (runs/name/'input4.jsonl').open()]
    assert len(rows) == len(b.actions)
    if codes: attach_codes(b, runs/name/'input4.npz')
    sets.append(b); family.append([r['parent'] for r in rows]); ids.append([r['id'] for r in rows])
    copy.append([int(r['id'][len(r['parent'])+1:].split('-')[0]) for r in rows])
menu = meta['menu']; ops = [o or 'STOP' for o in menu['ops']]
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
rows = [(i, j) for i in range(len(sets)) for j in range(len(sets[i].actions))]
taught = lambda r: part(family[r[0]][r[1]]) % 12 and part('share'+family[r[0]][r[1]]) % 8 < share
first = lambda r: copy[r[0]][r[1]] < copies
pool = [r for r in rows if taught(r) and first(r)]
# The main question: does a taught wording work with other names? The later name versions of the taught requests.
renamed = [r for r in rows if taught(r) and copy[r[0]][r[1]] >= (test or copies)]
panel = [r for r in rows if part(family[r[0]][r[1]]) % 12 == 0 and first(r)]
pick = lambda p, n, s: [p[k] for k in np.random.default_rng(s).permutation(len(p))[:n]]
if limit: pool = pick(pool, limit, 500)
renamed = pick(renamed, 3000, 163)
check = pick(pool, 500, 162)
if not os.environ.get('SMOKE'): most = max(most, len(pool))
wordings = lambda p: len({family[i][j] for i, j in p})

def batch(i, js):
    b = sets[i]; a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None])
    return a, relation.attach(packs[i], js, a, b.batch(js))

def measure(model, chosen, keep=False):
    model.eval(); total = Counter(); wrong = []
    by = defaultdict(list)
    for i, j in chosen: by[i].append(j)
    for i, js in sorted(by.items()):
        js = np.sort(np.array(js))
        for n in range(0, len(js), 24):
            some = js[n:n+24]; a, (enc, inp, types, pos, y) = batch(i, some)
            with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                o, v = model(model.embed(*enc), inp, types, pos, y[:, 1], y[:, 2], previous=y[:, 3:-1])
            o, v, y = o.argmax(-1).cpu().numpy(), v.argmax(-1).cpu().numpy(), y.cpu().numpy()
            for r in range(len(some)):
                first, trace = None, []
                for k, m in enumerate(np.flatnonzero(a == r)):
                    if keep: trace.append([int(y[m, 1]), int(y[m, 2]), y[m, 3:].tolist(), int(o[m]), v[m].tolist()])
                    op = ops[y[m, 2]]; total['steps'] += 1
                    bad = 'tool' if o[m] != y[m, 2] else 'argument' if any(y[m, s] >= 0 and v[m, s-3] != y[m, s] for s in range(3, y.shape[1])) else None
                    if bad:
                        total['wrong steps'] += 1
                        if first is None: first = f'{bad} at {op}' + (f' -> {ops[o[m]]}' if bad == 'tool' else '')
                total['requests'] += 1; total['exact'] += first is None
                if first: total['first error: '+first] += 1
                if keep and first: wrong.append([ids[i][some[r]], first, trace])
    model.train()
    return (dict(total.most_common()), wrong) if keep else total

torch.manual_seed(seed); rng = np.random.default_rng(seed)
model = f.MODELS['wireVSS']({**menu, 'context': info['context']}, info['roles'])
model.enable_argument_context(prefix=True); model.load_state_dict(state, strict=True); model = model.cuda()
if codes:
    width = 5*table.shape[1]; layer = model.codes = torch.nn.Linear(width, 192, bias=False).cuda(); torch.nn.init.zeros_(layer.weight)
    plain = model.embed
    model.embed = lambda v, t, c: plain(v[:, :-width], t, c)+layer(v[:, -width:].float()/127)
for p in (model.words, model.lexical): p.requires_grad_(False)
opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=rate)
by = defaultdict(list)
for i, j in pool: by[i].append(j)
setting = dict(folder=str(folder.relative_to(runs)), copies=copies, test=test or copies, share=share, seed=seed, codes=codes, rows=len(pool), wordings=wordings(pool),
               renamedRows=len(renamed), unseenRows=len(panel), unseenWordings=wordings(panel), parent=f.digest(parent), rate=rate)
print(setting, flush=True)
plan, log, start, n = [], [], time.monotonic(), 0
while True:
    if n % every == 0:
        s, m, u = measure(model, check), measure(model, renamed), measure(model, panel)
        log.append(dict(step=n, seconds=round(time.monotonic()-start), trained=[s['exact'], s['requests']],
                        otherNames=[m['exact'], m['requests']], unseen=[u['exact'], u['requests']]))
        print(log[-1], flush=True)
        if n >= most or s['exact'] >= enough*s['requests']: break
    if not plan:
        for i, js in by.items():
            js = rng.permutation(np.array(js)); js = js[np.argsort(sets[i].lens[js]//48, kind='stable')]
            plan += [(i, js[k:k+24]) for k in range(0, len(js), 24)]
        rng.shuffle(plan)
    i, js = plan.pop(); a, b = batch(i, js)
    for g in opt.param_groups: g['lr'] = rate*min(1, (n+1)/100)
    opt.zero_grad(set_to_none=True)
    with torch.autocast('cuda', dtype=torch.bfloat16): value = f.loss(model, b, torch.ones(len(a), device='cuda'))
    assert torch.isfinite(value)
    value.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(), 1., error_if_nonfinite=True); opt.step(); n += 1
s, _ = measure(model, check, True); m, wrong = measure(model, renamed, True); u, _ = measure(model, panel, True)
out.write_text(json.dumps(dict(**setting, steps=n, log=log, trained=s, otherNames=m, unseen=u, wrongOtherNames=wrong), indent=1)+'\n')
print('done', n, m['exact'], m['requests'], flush=True)
