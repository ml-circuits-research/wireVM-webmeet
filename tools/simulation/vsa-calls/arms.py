"""Four policies on the same rows, the same order and the same passes, each begun from nothing (review of 26 December 2026, 21:26).
usage: arms.py MIDDLE WAY OUT.json PASSES FOLDER...     through pworker, one job at a time
MIDDLE  sum     the wires added up, nothing tells one from another: toolVSS until 26 December
        bound   the wires added up, half of the sum with each wire bound to its place (BIND, then BUNDLE); no attention
        blocks  five layers of attention: wireVSS
WAY     pick    a tool out of 74 or STOP, and a pointer to a wire for each argument: the policies of today
        vector  one VSA vector for the whole call, TOOL*tool + the sum of slot*argument, cleaned by likeness under the schema of the tool
        placed  as vector, and the code of a wire also holds its place in the sequence, so two equal wires differ
        linked  as vector, and the code of a wire also holds the wires it is linked with, each bound to the kind of the link,
                three links away; no place: SOP Lang says by its links what depends on what, so the order does not count (owner)
PASSES 0 is a trial of thirty steps. No arm has a table of words beside the vector.
        copied  as linked, and the call may take the code of a wire out of the request instead of writing it: the wires, each bound to
                a key learned from it, are added into one vector (BIND, BUNDLE), and the key that the policy asks for is unbound from it.
                Names are numbered places here as in every policy, and 95 in 100 of the wires pointed at were met in training, so what
                this tries is the way the code gets into the call, not names never seen"""
from collections import defaultdict
from pathlib import Path
import base64, hashlib, importlib.util, json, os, subprocess, sys, time
import numpy as np, torch
from torch import nn
here = Path(__file__).resolve().parent; sys.path.insert(0, str(here.parent))
def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
base = module('starts', here.parent/'starts162/fit.py'); f = module('mass', here.parent/'mass38/train.py').f; runs = base.runs
middle, way, out, passes = sys.argv[1], sys.argv[2], Path(sys.argv[3]), int(sys.argv[4]); folders = [Path(p).resolve() for p in sys.argv[5:]]
assert middle in ('sum', 'bound', 'blocks') and way in ('pick', 'vector', 'placed', 'linked', 'copied'); mode = 'wireVSS' if middle == 'blocks' else 'toolVSS'; smoke = passes == 0; passes = max(passes, 1)
torch.set_num_threads(2); seed = 731; rate = float(os.environ.get('RATE') or f.MODELS[mode].learning_rate)
packs = sorted(str(p.relative_to(runs)) for folder in folders for p in folder.glob('pack-*') if p.is_dir())
lists = {(folder/'shown-words.json').read_bytes() for folder in folders}; assert len(lists) == 1
info, state = f.unpack(here.parents[2]/'models/wireVSS/weights/starting/wireVSS-mass38-repair112-731-joint.zip'); own = [r for r in info['roles'] if r < 2**32]
relation, _ = base.relations({**info, 'roles': own}, {**state, 'messages.weight': state['messages.weight'][:2*(len(own)+1)]}, packs, packs); info = relation.info; del state
menus = {json.dumps(json.loads((runs/name/'input4.json').read_bytes())['menu'], sort_keys=True) for name in packs}; assert len(menus) == 1
menu = {**json.loads(next(iter(menus))), 'table': False}
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
sets, train, unseen, ids = [], [], [], []
for i, name in enumerate(packs):
    b, meta, _ = f.data(runs/name/'input4', {**info, 'dataset': menu['dataset']})
    sets.append(b); rows = [json.loads(l) for l in (runs/name/'input4.jsonl').open()]; assert len(rows) == len(b.actions); ids.append([r['id'] for r in rows])
    for j, r in enumerate(rows):
        p = r['parent'] or r['id']
        if not p.startswith('starts162-'): train.append((i, j))
        elif part(p) % 12 == 0: unseen.append((i, j))
        elif int(r['id'][len(p)+1:].split('-')[0]) < 10: train.append((i, j))
pick = lambda p, n, s: [p[k] for k in np.random.default_rng(s).permutation(len(p))[:n]]
check, unseen = pick(train, 1500, 162), pick(unseen, 3000, 164)

class Calls(nn.Module):
    """One vector for a call. Codes are fixed; the only learned part is the matrix that writes the vector."""
    def __init__(self, links=0):
        super().__init__(); D = menu['dim']; names = sorted({s for k in menu['slots'] for s in k}); self.D = D
        asked = ['part TOOL', *('tool '+(o or 'STOP') for o in menu['ops']), *('slot '+s for s in names), 'even', *(f'place {i}' for i in range(menu['positions'] if way == 'placed' else 0)), *(f'link {i}' for i in range(2*(links+1) if way in ('linked', 'copied') else 0))]
        raw = subprocess.run(['node', str(here/'atoms.mjs'), str(D)], input=json.dumps(asked).encode(), stdout=subprocess.PIPE, check=True).stdout
        atoms = torch.from_numpy(np.unpackbits(np.frombuffer(raw, np.uint8).reshape(len(asked), D//8), axis=1, bitorder='little').astype(np.float32)*2-1)
        n = len(menu['ops']); arity = max(map(len, menu['slots'])); k = 1+n+len(names)
        self.write = nn.Linear(192, D)
        if way == 'copied': self.key, self.ask, self.weigh = nn.Linear(192, D), nn.Linear(192, D), nn.Linear(192, 1)
        for key, v in dict(tool=atoms[0], ops=atoms[1:1+n], slots=torch.cat((atoms[1+n:k], torch.zeros(1, D))), even=atoms[k], places=atoms[k+1:], ends=atoms[k+1:]).items(): self.register_buffer(key, v, persistent=False)
        self.register_buffer('slot', torch.tensor([[names.index(s) for s in o]+[len(names)]*(arity-len(o)) for o in menu['slots']]), persistent=False)
    @torch.no_grad()
    def codes(self, enc, ids, S, a, graph):
        """The code of everything an argument of each decision may be: the constants, then the wires of its request, all of one length."""
        known = torch.sign(enc[0].float()*2+self.even); cells = torch.cat((torch.arange(1, S+1, device=ids.device).expand(len(ids), -1), ids), 1); c = known[cells]
        if way == 'placed':
            # Bound with nothing learned: what the wire says, and where it stands.
            c = torch.cat((c[:, :S], (c[:, S:]+self.places[:ids.shape[1]])/2**.5), 1)
        c = c[a]
        if way in ('linked', 'copied'):
            # Half what the wire says, half the wires it is linked with, each bound to the kind and the direction of its link; those
            # hold the wires they are linked with, and so on. Without a place 24 calls in 100 point at a wire that has an equal one;
            # with links one, two and three away 5.9, 5.4 and 1.1, and the last are mostly the same word said twice.
            first = flat = c.flatten(0, 1); src, dest, role = graph[:3]
            for _ in range(3):
                near = torch.zeros_like(flat)
                for i in range(0, len(src), 65536):
                    s, d, r = src[i:i+65536], dest[i:i+65536], role[i:i+65536]
                    near.index_add_(0, s, flat[d]*self.ends[2*r]); near.index_add_(0, d, flat[s]*self.ends[2*r+1])
                flat = nn.functional.normalize(first+near*self.D**.5/near.norm(dim=1, keepdim=True).clamp_min(1e-6), dim=-1)*self.D**.5
            c = flat.view_as(c)
        return c
    def said(self, state, cells, code, y, S):
        """The vector of the call as the policy writes it, not clean."""
        v = self.write(state)
        if way == 'copied':
            seen = (torch.arange(cells.shape[1]-S, device=y.device)[None] < y[:, 1, None]).unsqueeze(-1); wires = cells[:, S:]
            memory = (self.key(wires)*code[:, S:]*torch.sigmoid(self.weigh(wires))*seen).sum(1)
            v = v+memory*self.ask(state)
        return v
    def target(self, y, code, a):
        given = (y[:, 3:] >= 0).unsqueeze(-1); arguments = code[torch.arange(len(y), device=y.device)[:, None], y[:, 3:].clamp_min(0)]
        return self.tool*self.ops[y[:, 2]] + (self.slots[self.slot[y[:, 2]]]*arguments*given).sum(1)
    def clean(self, vector, code, a, tools):
        """Likeness of the tools, and of everything on the board under each slot of the given tools."""
        v = nn.functional.normalize(vector, dim=-1)*self.D**-.5
        return (v*self.tool) @ self.ops.T, torch.bmm(v[:, None]*self.slots[self.slot[tools]], code.transpose(1, 2))

class Bound(f.MODELS['toolVSS']):
    def configure(self, catalog):
        M, W = 1024, 192; g = torch.Generator().manual_seed(162)
        self.project = nn.Sequential(nn.Linear(W, 2*W), nn.GELU(), nn.Linear(2*W, M))
        self.read = nn.Sequential(nn.LayerNorm(M+W), nn.Linear(M+W, 2*W), nn.GELU(), nn.Linear(2*W, W), nn.LayerNorm(W))
        places = torch.randint(0, 2, (catalog['positions'], M), generator=g).float()*2-1; places[:, :M//2] = 1; self.register_buffer('places', places, persistent=False)
    def represent(self, w):
        n = torch.arange(1, w.shape[1]+1, device=w.device).float().rsqrt()[None, :, None]
        summed = (self.project(w).float()*self.places[:w.shape[1]]).cumsum(1)*n
        return self.read(torch.cat((summed, w), -1)), w

torch.manual_seed(seed); rng = np.random.default_rng(seed)
model = (Bound if middle == 'bound' else f.MODELS[mode])({**menu, 'context': 'copied' if mode == 'wireVSS' else 'sum'}, info['roles']); model.enable_argument_context(prefix=True)
if way != 'pick': model.calls = Calls(len(info['roles']))
model = model.cuda(); S = menu['constants']
def allowed(types, a, y, tools, width):
    ok = model.domain[tools].gather(2, types[a, None, :].expand(-1, model.arity, -1).long())
    if model.current_slots is not None: ok[:, :, :S] &= ~model.current_slots[tools, :, None]
    return ok & (torch.arange(width, device=y.device)[None, None, :] < S+y[:, 1, None, None])
def batch(i, js):
    b = sets[i]; a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None]); return a, relation.attach(packs[i], js, a, b.batch(js))
def loss(b):
    if way == 'pick': return f.loss(model, b, torch.ones(len(b[4]), device='cuda'))
    enc, inp, types, a, y = b; _, _, state, cells, _ = model(model.embed(*enc), inp, types, a, y[:, 1], y[:, 2], previous=y[:, 3:-1], training_features=True)
    with torch.autocast('cuda', enabled=False):
        code = model.calls.codes(enc, inp[0], S, a, inp[1]); said = model.calls.said(state.float(), cells.float(), code, y, S); wanted = model.calls.target(y, code, a)
        return (1-nn.functional.cosine_similarity(said, wanted, dim=-1)).mean()

def measure(chosen, full=False):
    """Each decision given the right ones before it. margin: how far the tool, and each argument, stood before the next best; the least of them."""
    model.eval(); by = defaultdict(list); R = defaultdict(list); replies = 0
    for i, j in chosen: by[i].append(j)
    for i, js in sorted(by.items()):
        js = np.sort(np.array(js))
        for n in range(0, len(js), 12):
            some = js[n:n+12]; aa, (enc, inp, types, a, y) = batch(i, some)
            with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                table = model.embed(*enc); o, v, state, cells, _ = model(table, inp, types, a, y[:, 1], y[:, 2], previous=y[:, 3:-1], training_features=True)
            with torch.no_grad():
                if way == 'pick': o, v = o.float().log_softmax(-1), v.float().masked_fill(v <= -9e3, -torch.inf).log_softmax(-1).nan_to_num(-torch.inf)
                else:
                    code = model.calls.codes(enc, inp[0], S, a, inp[1]); said = model.calls.said(state.float(), cells.float(), code, y, S); o, v = model.calls.clean(said, code, a, y[:, 2])
                    ok = allowed(types, a, y, y[:, 2], v.shape[2]); v = v.masked_fill(~ok, -torch.inf)
                    given = y[:, 3:] >= 0; gold = y[:, 3:].clamp_min(0); same = (torch.bmm(code[torch.arange(len(y), device=y.device)[:, None], gold], code.transpose(1, 2)) > model.calls.D*.999) & ok
                    R['twins'].append(((same.sum(2) > 1) & given).any(1).cpu().numpy())
                given = y[:, 3:] >= 0; tool = o.argmax(-1) == y[:, 2]; args = (~given | (v.argmax(-1) == y[:, 3:])).all(1)
                two = o.topk(2).values; margin = two[:, 0]-two[:, 1]; far = v.topk(2).values; far = torch.where(given, (far[..., 0]-far[..., 1]).nan_to_num(torch.inf), torch.inf).min(1).values
            for k, t in (('tool', tool), ('args', args), ('margin', torch.minimum(margin, far)), ('some', given.any(1))): R[k].append(t.cpu().numpy())
            wrong = np.zeros(len(some), bool); np.logical_or.at(wrong, aa, ~(tool & args).cpu().numpy()); replies += int((~wrong).sum())
    model.train(); R = {k: np.concatenate(v) for k, v in R.items()}; whole = R['tool'] & R['args']; share = lambda x: round(100*float(np.mean(x)), 1)
    r = dict(replies=round(100*replies/len(chosen), 1), calls=share(whole), tool=share(R['tool']), arguments=share(R['args'][R['some']]))
    if full:
        order = np.argsort(R['margin']); r['decisions'] = len(whole); r['rightWithoutTheLeastSure'] = {f'{q}%': share(whole[order[int(len(order)*q/100):]]) for q in (0, 5, 10, 20)}
        r['wrongAmongTheLeastSure'] = {f'{q}%': share(~whole[order[:int(len(order)*q/100)]]) for q in (5, 10, 20)}
        r['margin'] = {k: [round(float(x), 4) for x in np.quantile(R['margin'][m], (.1, .25, .5, .75, .9))] for k, m in (('right', whole), ('wrong', ~whole)) if m.any()}
        if 'twins' in R: r['argumentHasATwin'] = share(R['twins']); r['callsWithoutTwins'] = share(whole[~R['twins']]); r['callsWithTwins'] = share(whole[R['twins']]) if R['twins'].any() else None
    return r

used = [p for k, p in model.named_parameters() if way == 'pick' or not k.startswith(('op.', 'role.', 'query.', 'previous.', 'earlier.') if way == 'copied' else ('op.', 'role.', 'query.', 'keys.', 'previous.', 'earlier.'))]
opt = torch.optim.AdamW(used, lr=rate); by = defaultdict(list)
for i, j in train: by[i].append(j)
print(dict(middle=middle, way=way, trained=len(train), unseen=len(unseen), passes=passes, rate=rate, numbers=sum(p.numel() for p in used)), flush=True)
start, n, report = time.monotonic(), 0, []
for k in range(1, passes+1):
    plan = []
    for i, js in by.items():
        js = rng.permutation(np.array(js)); js = js[np.argsort(sets[i].lens[js]//48, kind='stable')]; m = 0
        while m < len(js):
            longest = int(sets[i].lens[js[min(m+23, len(js)-1)]]); size = max(2, min(24, int(24*(700/max(700, longest))**2))); budget = 160*(700/max(700, longest))**2
            while size > 1 and sets[i].actions[js[m:m+size]].sum() > budget: size -= 1
            plan.append((i, js[m:m+size])); m += size
    rng.shuffle(plan); total = passes*len(plan)
    if smoke: plan = sorted(plan, key=lambda s: int(sets[s[0]].actions[s[1]].sum())*int(sets[s[0]].lens[s[1]].max()), reverse=True)[:15]+plan[:15]
    for i, js in plan:
        for g in opt.param_groups: g['lr'] = rate*min(1, (n+1)/200)*(1-.9*n/total)
        a, b = batch(i, js); opt.zero_grad(set_to_none=True)
        with torch.autocast('cuda', dtype=torch.bfloat16): value = loss(b)
        assert torch.isfinite(value); value.backward(); torch.nn.utils.clip_grad_norm_(used, 1., error_if_nonfinite=True); opt.step(); n += 1
    last = smoke or k == passes; report.append(dict(passes=k, step=n, seconds=round(time.monotonic()-start), loss=round(float(value), 4), trained=measure(check[:300] if smoke else check), unseen=measure(unseen[:300] if smoke else unseen, full=last)))
    print(report[-1], flush=True)
print(dict(peakGiB=round(torch.cuda.max_memory_allocated()/2**30, 1)), flush=True)
if not smoke:
    out.write_text(json.dumps(dict(middle=middle, way=way, trained=len(train), rate=rate, seed=seed, report=report), indent=1)+'\n'); torch.save({k: v.half().cpu() for k, v in model.state_dict().items()}, out.with_suffix('.pt'))
