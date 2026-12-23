"""Can the small policy learn a few drawing rows by heart, and does more variety in wording help on unseen wording?
usage: memorise.py OUT.json PACK [PACK ...]      through gpu-run.sh, one job at a time

Every run starts from the public weights. Nothing here is a candidate and no weights are kept.
A row counts as exact when every step is right given the correct steps before it."""
from collections import Counter, defaultdict
from pathlib import Path
import hashlib, importlib.util, json, math, os, sys, time
import numpy as np, torch
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
base = module('starts', here/'fit.py'); f = module('mass', here.parent/'mass38/train.py').f
runs = base.runs
smoke = bool(os.environ.get('SMOKE'))
out, packs = Path(sys.argv[1]), [str(Path(p).resolve().relative_to(runs)) for p in sys.argv[2:]]
assert not out.exists() and packs
torch.set_num_threads(2)
parent = runs/'repair112/wireVSS-mass38-repair112-731-joint.zip'
info, state = f.unpack(parent)
relation, _ = base.relations(info, state, packs, packs)
info, state = relation.info, relation.state
# CODES=codes.npz adds the discovered code of each word in a syntax wire, kept apart by the slot it fills.
# The new layer starts at zero, so the first answer is that of the public model.
codes = os.environ.get('CODES'); groups = dict(verb=0, head=1, dependent=2, marker=3, conjunction=3, modifier=4, discourse=4, auxiliary=4, negation=4)
def attach_codes(b, path):
    def seed(t):
        h = 2166136261
        for c in t.encode(): h = ((h ^ c)*16777619) & 0xffffffff
        return h or 1
    global table, known
    if 'table' not in globals():
        z = np.load(codes); table, known = z['codes'].astype(np.int16), {}
        for i, w in enumerate(z['words'].tolist()):
            for x in (w, w.capitalize(), w.upper()): known.setdefault(seed('v'+x), i)
    slot = {seed('r'+json.dumps(['syntax.'+t, k, 'str', n], separators=(',', ':'))): g
            for t in ('clause', 'nominal', 'relation', 'coordination') for k, g in groups.items() for n in range(12)}
    with np.load(path) as z: atoms, sizes = z['atoms'], z['sizes']
    owner = np.repeat(np.arange(len(sizes)), sizes); extra = np.zeros((len(sizes), 5, table.shape[1]), np.int16)
    for n in np.flatnonzero(np.isin(atoms[:, 0], np.array(list(slot), np.uint32))):
        w = known.get(int(atoms[n, 1]))
        if w is not None: extra[owner[n], slot[int(atoms[n, 0])]] += table[w]
    b.vectors = torch.cat((b.vectors, torch.from_numpy(extra.reshape(len(sizes), -1)).to(b.vectors.device)), 1)
sets, family, ids = [], [], []
for name in packs:
    b, meta, _ = f.data(runs/name/'input4', info)
    rows = [json.loads(l) for l in (runs/name/'input4.jsonl').open()]
    assert len(rows) == len(b.actions)
    if codes: attach_codes(b, runs/name/'input4.npz')
    sets.append(b); family.append([r['parent'] for r in rows]); ids.append([r['id'] for r in rows])
menu = meta['menu']; ops = [o or 'STOP' for o in menu['ops']]
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
rows = [(i, j) for i in range(len(sets)) for j in range(len(sets[i].actions))]
unseen = [r for r in rows if part(family[r[0]][r[1]]) % 12 == 0]
seen = [r for r in rows if part(family[r[0]][r[1]]) % 12]
pick = lambda pool, n, s=162: [pool[k] for k in np.random.default_rng(s).permutation(len(pool))[:n]]
panel = pick(unseen, 1500)

def step(model, i, js):
    b = sets[i]; batch = b.batch(js)
    a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None])
    return a, relation.attach(packs[i], js, a, batch)

def measure(model, chosen, keep=False):
    model.eval(); total = Counter(); wrong = []
    by = defaultdict(list)
    for i, j in chosen: by[i].append(j)
    for i, js in sorted(by.items()):
        js = np.sort(np.array(js))
        for n in range(0, len(js), 24):
            part_ = js[n:n+24]; a, batch = step(model, i, part_)
            enc, inp, types, pos, y = batch
            with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                o, v = model(model.embed(*enc), inp, types, pos, y[:, 1], y[:, 2], previous=y[:, 3:-1])
            o, v, y = o.argmax(-1).cpu().numpy(), v.argmax(-1).cpu().numpy(), y.cpu().numpy()
            for r in range(len(part_)):
                good = True
                for m in np.flatnonzero(a == r):
                    op = ops[y[m, 2]]; total['steps'] += 1; total['steps '+op] += 1
                    if o[m] != y[m, 2]:
                        good = False; total['wrong tool'] += 1; total[f'tool {op} -> {ops[o[m]]}'] += 1
                    for s in range(3, y.shape[1]):
                        if y[m, s] >= 0 and v[m, s-3] != y[m, s]:
                            good = False; total[f'argument {op} {s-3}'] += 1
                total['requests'] += 1; total['exact'] += good
                if keep and not good: wrong.append(ids[i][part_[r]])
    model.train()
    return (dict(total), wrong) if keep else dict(total)

def train(name, pool, steps, rate=.00015, thaw=False, every=None):
    torch.manual_seed(731); rng = np.random.default_rng(731)
    model = f.MODELS['wireVSS']({**menu, 'context': info['context']}, info['roles'])
    model.enable_argument_context(prefix=True); model.load_state_dict(state, strict=True); model = model.cuda()
    if codes:
        width = 5*table.shape[1]; layer = model.codes = torch.nn.Linear(width, 192, bias=False).cuda(); torch.nn.init.zeros_(layer.weight)
        plain = model.embed
        model.embed = lambda v, t, c: plain(v[:, :-width], t, c)+layer(v[:, -width:].float()/127)
    if not thaw:
        for p in (model.words, model.lexical): p.requires_grad_(False)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=rate)
    by = defaultdict(list)
    for i, j in pool: by[i].append(j)
    check, plan, log, start = pick(pool, 500), [], [], time.monotonic()
    steps = 30 if smoke else steps
    for n in range(steps+1):
        if n % (every or steps) == 0 or n == steps:
            s, u = measure(model, check), measure(model, panel)
            log.append(dict(step=n, seconds=round(time.monotonic()-start), trained=[s['exact'], s['requests']], unseen=[u['exact'], u['requests']]))
            print(name, log[-1], flush=True)
        if n == steps: break
        if not plan:
            for i, js in by.items():
                js = rng.permutation(np.array(js)); js = js[np.argsort(sets[i].lens[js]//48, kind='stable')]
                plan += [(i, js[k:k+24]) for k in range(0, len(js), 24)]
            rng.shuffle(plan)
        i, js = plan.pop(); a, batch = step(model, i, js)
        for g in opt.param_groups: g['lr'] = rate*(.05+.95*.5*(1+math.cos(math.pi*n/steps)))
        opt.zero_grad(set_to_none=True)
        with torch.autocast('cuda', dtype=torch.bfloat16): value = f.loss(model, batch, torch.ones(len(a), device='cuda'))
        assert torch.isfinite(value)
        value.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(), 1., error_if_nonfinite=True); opt.step()
    s, ws = measure(model, check, True); u, wu = measure(model, panel, True)
    return dict(name=name, families=len({family[i][j] for i, j in pool}), rows=len(pool), steps=steps, rate=rate, wordsTrained=thaw,
                log=log, trained=s, unseen=u, wrongTrained=ws, wrongUnseen=wu)

few = pick(seen, 500, 500)
share = lambda k: [r for r in seen if part('share'+family[r[0]][r[1]]) % 8 < k]
plan = [('500 rows, as in training', few, 2500, .00015, False, 500), ('500 rows, word vectors trained', few, 2500, .00015, True, 500),
        ('500 rows, word vectors trained, faster', few, 2500, .0006, True, 500)]
plan += [(f'{k}/8 of the wordings', share(k), 3000, .00015, False, 3000) for k in (1, 2, 4, 8)]
plan += [('8/8 of the wordings, word vectors trained, faster', share(8), 3000, .0006, True, 3000)]
if codes: plan = [('8/8 of the wordings, discovered codes', share(8), 3000, .00015, False, 1000), ('1/8 of the wordings, discovered codes', share(1), 3000, .00015, False, 3000)]
report = dict(parent=f.digest(parent), codes=codes, packs=packs, rows=len(rows), families=len({x for s in family for x in s}), unseenFamilies=len({family[i][j] for i, j in unseen}), runs=[])
print({k: v for k, v in report.items() if k != 'runs'}, flush=True)
for p in plan:
    report['runs'].append(train(*p)); out.with_suffix('.part').write_text(json.dumps(report, indent=1))
out.with_suffix('.part').rename(out)
