"""Four policies on the same rows, the same order and the same passes, each begun from nothing (review of 26 December 2026, 21:26).
usage: arms.py MIDDLE WAY OUT.json PASSES FOLDER...     through pworker, one job at a time
MIDDLE  sum     the wires added up, nothing tells one from another: toolVSS until 26 December
        bound   the wires added up, half of the sum with each wire bound to its place (BIND, then BUNDLE); no attention
        wide    as bound, with 2,048 numbers in the sum and 1,024 to write the call from, in place of 1,024 and 192
        asked   eight learned questions put to all the wires at once, three times, each time from what the last answers said; the work
                grows with the number of wires and not with its square
        graph   four rounds in which each wire hears only from the wires it is linked with, then the eight questions; the work grows with
                the number of links
        blocks  five layers of attention: wireVSS; blocks1 and blocks2 keep one and two of them
        With _sorted after it the wires are read in the order of their dependencies: a wire after every wire it names with $, and wires that
        do not depend on each other as they were written. With _once a key of a kind of wire has one code however often the wire repeats it;
        today the first, second and third `object` of a draw.result are strangers. A key of another kind of wire keeps a code of its own (owner,
        26 December, 23:24). With _levels
        the wires one, two and three links away are added apart, weighed by the number of links, and nothing comes back to the wire it left
        With _s7 or another number, another order of the rows and another beginning
WAY     pick    a tool out of 74 or STOP, and a pointer to a wire for each argument: the policies of today
        vector  one VSA vector for the whole call, TOOL*tool + the sum of slot*argument, cleaned by likeness under the schema of the tool
        placed  as vector, and the code of a wire also holds its place in the sequence, so two equal wires differ
        linked  as vector, and the code of a wire also holds the wires it is linked with, each bound to the kind of the link,
                three links away; no place: SOP Lang says by its links what depends on what, so the order does not count (owner)
        tied    as sharp, with what a wire says and the wires it is linked with joined by BIND and not by a sum (review of 26 December, 23:11)
PASSES 0 is a trial of thirty steps. No arm has a table of words beside the vector.
        sharp   as linked, and the fit also asks that the clean-up chooses rightly. The code of the wire wanted and that of the nearest
                other one allowed there are 0.73 to 0.89 alike (rivals.py), so a vector near to the right one still falls on another wire
        copied  as linked, and the call may take the code of a wire out of the request instead of writing it: the wires, each bound to
                a key learned from it, are added into one vector (BIND, BUNDLE), and the key that the policy asks for is unbound from it.
                Names are numbered places here as in every policy, and 95 in 100 of the wires pointed at were met in training, so what
                this tries is the way the code gets into the call, not names never seen"""
from collections import defaultdict
from pathlib import Path
import base64, hashlib, heapq, importlib.util, json, os, subprocess, sys, time
import numpy as np, torch
from torch import nn
here = Path(__file__).resolve().parent; sys.path.insert(0, str(here.parent))
def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
base = module('starts', here.parent/'starts162/fit.py'); f = module('mass', here.parent/'mass38/train.py').f; runs = base.runs
(middle, *tags), way, out, passes = sys.argv[1].split('_'), sys.argv[2], Path(sys.argv[3]), int(sys.argv[4]); folders = [Path(p).resolve() for p in sys.argv[5:]]
assert middle in ('sum', 'bound', 'wide', 'asked', 'graph', 'blocks', 'blocks1', 'blocks2') and not (middle == 'wide' and way == 'pick') and way in ('pick', 'vector', 'placed', 'linked', 'copied', 'sharp', 'tied', 'pieces'); mode = 'wireVSS' if middle.startswith('blocks') else 'toolVSS'; smoke = passes == 0; passes = max(passes, 1)
torch.set_num_threads(2); seed = next((int(x[1:]) for x in tags if x[1:].isdigit()), 731); ordered = 'sorted' in tags; assert not ordered or middle.startswith('blocks'); rate = float(os.environ.get('RATE') or f.MODELS[mode].learning_rate)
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
def atoms_of(seeds):
    # encoder.mjs, atomBytes: 32 numbers of plus and minus one from each word.
    u = seeds.astype(np.uint32)[:, None]^(np.arange(1, menu['dim']//32+1, dtype=np.uint32)*np.uint32(0x9e3779b9))
    u = (u^(u >> 16))*np.uint32(0x7feb352d); u = (u^(u >> 15))*np.uint32(0x846ca68b); u ^= u >> 16
    return np.unpackbits(u.astype('<u4').view(np.uint8).reshape(len(seeds), -1), axis=1, bitorder='little').astype(np.int8)*2-1
def tied(pairs, sizes, device):
    """Each wire as one product (BIND) of its keys with their values: any difference makes another code. A value stands twice in the bundle of a
    wire, under its key and under `value`; in a product the two would cancel, so it is taken under its key only."""
    wire = np.repeat(np.arange(len(sizes)), sizes); keep = ~np.isin(pairs[:, 0], [seed_of('rvalue'), seed_of('raddress')]); wire, pairs = wire[keep], pairs[keep]
    (keys, k), (values, v) = (np.unique(pairs[:, c], return_inverse=True) for c in (0, 1)); A, V = (torch.from_numpy(atoms_of(s)).to(device) for s in (keys, values)); minus = torch.zeros(len(sizes), menu['dim'], dtype=torch.int16, device=device)
    for m in range(0, len(wire), 65536):
        at = slice(m, m+65536); minus.index_add_(0, torch.from_numpy(wire[at]).to(device), (A[torch.from_numpy(k[at]).to(device)]*V[torch.from_numpy(v[at]).to(device)] < 0).to(torch.int16))
    return (1-2*(minus % 2)).to(torch.int8)
def seed_of(text):
    h = 2166136261
    for c in text.encode(): h = (h^c)*16777619 & 0xffffffff
    return h or 1
if way == 'tied':
    for b, name in zip(sets, packs):
        with np.load(runs/name/'input4.npz') as z: b.vectors = torch.cat((b.vectors, tied(z['atoms'], b.sizes, 'cuda')), 1)   # the bundle that the policy reads, and beside it the code
    torch.cuda.empty_cache()
keyed = 'once' in tags; assert not (keyed and way == 'tied'); named = {h: (kind, key, held) for kind, key, held, n, h in json.loads((here/'keys.json').read_text())} if keyed else {}
if keyed:
    # TYPE*type + SOURCE*source + for every key KEY*value and VALUE*value, a link as KEY*reference, and KEY*NUMBER n where the key is repeated (owner, 26 December,
    # 23:30). Without ADDRESS*session, once for the wire and once more for every link, which says nothing and grows with the square of the links.
    for b, name in zip(sets, packs):
        with np.load(runs/name/'input4.npz') as z: pairs = z['atoms']
        wire = np.repeat(np.arange(len(b.sizes)), b.sizes); keep = pairs[:, 0] != seed_of('raddress'); wire, pairs = wire[keep], pairs[keep].astype(np.int64)
        old, where = np.unique(pairs[:, 0], return_inverse=True); one = np.array([seed_of('r'+json.dumps([*named[h], 0], separators=(',', ':'))) if h in named else h for h in old.tolist()], np.int64); pairs[:, 0] = one[where]
        (rows, count) = np.unique(np.stack((wire[np.isin(where, [k for k, h in enumerate(old.tolist()) if h in named])], pairs[np.isin(where, [k for k, h in enumerate(old.tolist()) if h in named]), 0])), axis=1, return_counts=True); many = count > 1
        reference = seed_of('vreference'); linked = pairs[:, 1] == reference; first = np.ones(len(pairs), bool); same = np.unique(np.stack((wire[linked], pairs[linked, 0])), axis=1, return_index=True)[1]; first[linked] = False; first[np.flatnonzero(linked)[same]] = True
        wire = np.concatenate((wire[first], rows[0, many])); pairs = np.concatenate((pairs[first], np.stack((rows[1, many], [seed_of(f'vNUMBER {n}') for n in count[many]]), 1) if many.any() else pairs[:0]))
        (keys, k), (values, v) = (np.unique(pairs[:, c], return_inverse=True) for c in (0, 1)); A, V = (torch.from_numpy(atoms_of(s)).cuda() for s in (keys, values)); whole = torch.zeros(len(b.sizes), menu['dim'], device='cuda')
        for m in range(0, len(wire), 65536): at = slice(m, m+65536); whole.index_add_(0, torch.from_numpy(wire[at]).cuda(), (A[torch.from_numpy(k[at]).cuda()]*V[torch.from_numpy(v[at]).cuda()]).float())
        b.vectors = whole.to(b.vectors.dtype); b.sizes = np.maximum(np.bincount(wire, minlength=len(b.sizes)), 1).astype(b.sizes.dtype); del whole, A, V
    torch.cuda.empty_cache()
pick = lambda p, n, s: [p[k] for k in np.random.default_rng(s).permutation(len(p))[:n]]
check, unseen = pick(train, 1500, 162), pick(unseen, 3000, 164)

FROM = 1024 if middle == 'wide' else 192   # the numbers from which a call is written
class Calls(nn.Module):
    """One vector for a call. Codes are fixed; the only learned part is the matrix that writes the vector."""
    def __init__(self, links=0):
        super().__init__(); D = menu['dim']; names = sorted({s for k in menu['slots'] for s in k}); self.D = D
        asked = ['part TOOL', *('tool '+(o or 'STOP') for o in menu['ops']), *('slot '+s for s in names), 'even', *(f'place {i}' for i in range(menu['positions'] if way == 'placed' else 0)), *(f'link {i}' for i in range(2*(links+1) if way in ('linked', 'copied', 'sharp', 'tied') else 0))]
        raw = subprocess.run(['node', str(here/'atoms.mjs'), str(D)], input=json.dumps(asked).encode(), stdout=subprocess.PIPE, check=True).stdout
        atoms = torch.from_numpy(np.unpackbits(np.frombuffer(raw, np.uint8).reshape(len(asked), D//8), axis=1, bitorder='little').astype(np.float32)*2-1)
        n = len(menu['ops']); arity = max(map(len, menu['slots'])); k = 1+n+len(names)
        self.write = nn.Linear(FROM, D)
        self.sure = nn.Parameter(torch.tensor(3.)) if way in ('sharp', 'tied') else None   # how strongly a small difference in likeness counts
        if way == 'copied': self.key, self.ask, self.weigh = nn.Linear(192, D), nn.Linear(FROM, D), nn.Linear(192, 1)
        for key, v in dict(tool=atoms[0], ops=atoms[1:1+n], slots=torch.cat((atoms[1+n:k], torch.zeros(1, D))), even=atoms[k], places=atoms[k+1:], ends=atoms[k+1:]).items(): self.register_buffer(key, v, persistent=False)
        self.register_buffer('slot', torch.tensor([[names.index(s) for s in o]+[len(names)]*(arity-len(o)) for o in menu['slots']]), persistent=False)
    @torch.no_grad()
    def codes(self, enc, ids, S, a, graph):
        """The code of everything an argument of each decision may be: the constants, then the wires of its request, all of one length."""
        known = enc[0][:, self.D:].float() if way == 'tied' else torch.sign(enc[0].float()*2+self.even); cells = torch.cat((torch.arange(1, S+1, device=ids.device).expand(len(ids), -1), ids), 1); c = known[cells]
        if way == 'placed':
            # Bound with nothing learned: what the wire says, and where it stands.
            c = torch.cat((c[:, :S], (c[:, S:]+self.places[:ids.shape[1]])/2**.5), 1)
        c = c[a]
        if way in ('linked', 'copied', 'sharp', 'tied'):
            # Half what the wire says, half the wires it is linked with, each bound to the kind and the direction of its link; those
            # hold the wires they are linked with, and so on. Without a place 24 calls in 100 point at a wire that has an equal one;
            # with links one, two and three away 5.9, 5.4 and 1.1, and the last are mostly the same word said twice.
            first = flat = c.flatten(0, 1); src, dest, role = graph[:3]
            for _ in range(3):
                near = torch.zeros_like(flat)
                for i in range(0, len(src), 65536):
                    s, d, r = src[i:i+65536], dest[i:i+65536], role[i:i+65536]
                    near.index_add_(0, s, flat[d]*self.ends[2*r]); near.index_add_(0, d, flat[s]*self.ends[2*r+1])
                if way == 'tied':
                    # BIND and not a sum. The linked wires are made plus and minus one again before they are bound: a product of products has a few huge
                    # numbers, and two codes that share them look the same. A wire with no link is tied to an atom of its own.
                    alone = near.abs().sum(1, keepdim=True) < 1e-6; flat = first*torch.where(alone, self.tool, torch.sign(near*2+self.even)); continue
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
        M, W = 2048 if middle == 'wide' else 1024, 192; g = torch.Generator().manual_seed(162)
        self.project = nn.Sequential(nn.Linear(W, 2*W), nn.GELU(), nn.Linear(2*W, M))
        self.read = nn.Sequential(nn.LayerNorm(M+W), nn.Linear(M+W, FROM), nn.GELU(), nn.Linear(FROM, FROM), nn.LayerNorm(FROM)) if middle == 'wide' else nn.Sequential(nn.LayerNorm(M+W), nn.Linear(M+W, 2*W), nn.GELU(), nn.Linear(2*W, W), nn.LayerNorm(W))
        places = torch.randint(0, 2, (catalog['positions'], M), generator=g).float()*2-1; places[:, :M//2] = 1; self.register_buffer('places', places, persistent=False)
    def represent(self, w):
        n = torch.arange(1, w.shape[1]+1, device=w.device).float().rsqrt()[None, :, None]
        summed = (self.project(w).float()*self.places[:w.shape[1]]).cumsum(1)*n
        h = self.read(torch.cat((summed, w), -1)); self.whole = h   # what the call is written from; the choice of today, unused here, takes 192 of it
        return h[..., :192], w

class Asked(f.MODELS['toolVSS']):
    def configure(self, catalog):
        W, self.many = 192, 8; self.pos = nn.Embedding(catalog['positions'], W); nn.init.normal_(self.pos.weight, std=.02)
        self.key, self.value, self.question, self.before, self.read = nn.Linear(W, W), nn.Linear(W, W), nn.Linear(W, self.many*W), nn.LayerNorm(W), nn.LayerNorm(W)
        self.mix = nn.Sequential(nn.LayerNorm((self.many+1)*W), nn.Linear((self.many+1)*W, 2*W), nn.GELU(), nn.Linear(2*W, W))
    def represent(self, w):
        # self.now: the place of the decision in each row; nothing after it is read.
        at = torch.arange(len(w), device=w.device); x = w+self.pos.weight[:w.shape[1]]; hidden = torch.arange(w.shape[1], device=w.device)[None] > self.now[:, None]; k, v, h = self.key(x), self.value(x), x[at, self.now]
        for _ in range(3):
            q = self.question(self.before(h)).view(len(w), self.many, -1)
            told = (torch.bmm(q, k.transpose(1, 2))/192**.5).float().masked_fill(hidden[:, None], -torch.inf).softmax(-1).to(v.dtype) @ v
            h = h+self.mix(torch.cat((told.flatten(1), h), -1))
        return self.read(h)[:, None].expand(-1, w.shape[1], -1), w

class Graph(Asked):
    def configure(self, catalog):
        super().configure(catalog); W = 192; self.link = nn.Embedding(2*(len(info['roles'])+1), W); nn.init.normal_(self.link.weight, std=W**-.5)
        self.rounds = nn.ModuleList(nn.Sequential(nn.LayerNorm(3*W), nn.Linear(3*W, 2*W), nn.GELU(), nn.Linear(2*W, W)) for _ in range(4))
    def represent(self, w):
        n, L, W = w.shape; S = self.constants; src, dest, role = self.links[:3]; width = S+L; both = (src % width >= S) & (dest % width >= S); src, dest, role = src[both], dest[both], role[both]
        s, d = src//width*L+src % width-S, dest//width*L+dest % width-S; h = w.reshape(-1, W)
        for step in self.rounds:
            out = torch.zeros_like(h, dtype=torch.float32).index_add_(0, s, (h[d]*self.link(2*role)).float()); into = torch.zeros_like(out).index_add_(0, d, (h[s]*self.link(2*role+1)).float())
            h = h+step(torch.cat((h, out, into), -1))
        h = h.view(n, L, W); state, _ = super().represent(h)
        return state, h

torch.manual_seed(seed); rng = np.random.default_rng(seed)
model = (Graph if middle == 'graph' else Asked if middle == 'asked' else Bound if middle in ('bound', 'wide') else f.MODELS[mode])({**menu, 'context': 'copied' if mode == 'wireVSS' else 'sum'}, info['roles']); model.enable_argument_context(prefix=True)
if middle in ('blocks1', 'blocks2'): model.blocks = model.blocks[:int(middle[-1])]
if way not in ('pick', 'pieces'): model.calls = Calls(len(info['roles']))
class Shared(nn.Module):
    """One vector for a key of a kind of wire, and beside it what its first, second or third place learns of its own, from nothing."""
    def __init__(self, own, of):
        super().__init__(); self.own, self.key = own, nn.Embedding(max(of)+1, own.embedding_dim); self.register_buffer('of', torch.tensor(of), persistent=False); given = torch.tensor(of) > 0
        with torch.no_grad(): nn.init.normal_(self.key.weight, std=float(own.weight[given].std())); self.key.weight[0] = 0; own.weight[given] = 0
    def forward(self, i): return self.own(i)+self.key(self.of[i])
if keyed:
    names = {k: i+1 for i, k in enumerate(sorted(set(named.values())))}
    kinds = [0]+[names[named[h]] if h in named else 0 for h in info['roles']]; model.messages = Shared(model.messages, [2*k+d if k else 0 for k in kinds for d in (0, 1)])
def walks(base, graph, codes):
    """What stands one, two and three links from each wire, each apart and each bound to the links on the way; no way turns back."""
    src, dest, role = graph[:3]; n = len(src); to, fr, kind = torch.cat((src, dest)), torch.cat((dest, src)), torch.cat((2*role, 2*role+1)); back = torch.cat((torch.arange(n, 2*n), torch.arange(n))).to(src.device)
    many = torch.bincount(to, minlength=len(base)).clamp_min(1).float().rsqrt()[:, None]; said, out = base[fr], []
    for k, code in enumerate(codes):
        if k: said = (heard[fr]-said[back])*many[fr]
        said = said*code(kind); heard = torch.zeros(len(base), base.shape[1], dtype=said.dtype, device=base.device).index_add_(0, to, said); out.append(heard*many)
    return out
if 'levels' in tags:
    model.further = nn.ModuleList(nn.Embedding(2*(len(info['roles'])+1), 192) for _ in range(2))
    def propagate(original, graph, messages, passes, late=None): base = original.flatten(0, 1); return (base+sum(walks(base, graph, (messages, *model.further)))).view_as(original)
    sys.modules[next(c for c in type(model).__mro__ if 'conditioned_roles' in c.__dict__).__module__].propagate = propagate
class Pieces(nn.Module):
    """An argument said in pieces: a vector for what the wire itself says and one for what stands one, two and three links from it. Each is
    compared with the same piece of every wire the schema allows, never with a sum of pieces, and the wire is the one that fits them all."""
    def __init__(self):
        super().__init__(); D = menu['dim']; g = torch.Generator().manual_seed(163); self.write = nn.ModuleList(nn.Linear(192, D) for _ in range(4)); self.sure = nn.Parameter(torch.full((4,), 3.))
        of = [2*k+d if k else 2*len(names)+2+2*i+d for i, k in enumerate(kinds) for d in (0, 1)] if keyed else list(range(2*(len(info['roles'])+1)))
        self.register_buffer('ends', (torch.randint(0, 2, (max(of)+1, D), generator=g).float()*2-1)[torch.tensor(of)], persistent=False)
    @torch.no_grad()
    def codes(self, enc, ids, S, a, graph):
        known = enc[0].float()*enc[-1].float().clamp_min(1).rsqrt()[:, None]; c = known[torch.cat((torch.arange(1, S+1, device=ids.device).expand(len(ids), -1), ids), 1)][a]; flat = c.flatten(0, 1)
        return [nn.functional.normalize(x, dim=-1).view_as(c) for x in (flat, *walks(flat, graph, [lambda i: self.ends[i]]*3))]
    def forward(self, q, enc, ids, S, a, graph, y, v):
        no = v < -9e3; score, parts, gold = 0, 0, y[:, 3:].clamp_min(0); given = y[:, 3:] >= 0; at = torch.arange(len(y), device=y.device)[:, None]
        for k, code in enumerate(self.codes(enc, ids, S, a, graph)):
            like = torch.bmm(nn.functional.normalize(self.write[k](q.float()), dim=-1), code.transpose(1, 2))*self.sure[k].exp(); score = score+like; p = like.masked_fill(no, -1e4).log_softmax(-1)
            same = torch.bmm(code[at, gold], code.transpose(1, 2)) > .999; same = same.scatter(2, gold[..., None], True) & ~no
            parts = parts-p.masked_fill(~same, -1e4).logsumexp(-1)[given].sum()
        return score.masked_fill(no, -1e4), parts/len(y)
if way == 'tied': whole_embed = model.embed; model.embed = lambda v, *rest: whole_embed(v[:, :menu['dim']], *rest)
if way == 'pieces': model.pieces = Pieces(); model.query.register_forward_hook(lambda m, i, o: setattr(model, 'asked', o))
model = model.cuda(); S = menu['constants']
if ordered:
    plainly = model.represent
    def represent(w):
        # The wires after the decision wait at the end, so that the decision reads all that stood before it and nothing else.
        n, L, _ = w.shape; at = torch.arange(L, device=w.device)[None]; now = model.now[:, None]; o = model.order
        rank = torch.where(o < now, at, L+at); rank = torch.where(o == now, torch.full_like(rank, L), rank); rank = torch.where(o > now, 2*L+o, rank)
        o = o.gather(1, rank.argsort(1)); back = o.argsort(1); index = o[..., None].expand_as(w)
        state, h = plainly(w.gather(1, index)); index = back[..., None].expand_as(w)
        return state.gather(1, index), h.gather(1, index)
    model.represent = represent
def allowed(types, a, y, tools, width):
    ok = model.domain[tools].gather(2, types[a, None, :].expand(-1, model.arity, -1).long())
    if model.current_slots is not None: ok[:, :, :S] &= ~model.current_slots[tools, :, None]
    return ok & (torch.arange(width, device=y.device)[None, None, :] < S+y[:, 1, None, None])
def by_dependency(b, j):
    """The places of the wires of a row in the order of their dependencies. A result names only what stood before it, so the order of
    a request does not change when calls are added."""
    n = int(b.lens[j]); wires = b.wire[b.starts[j]:b.starts[j]+n]; need, used = [0]*n, [[] for _ in range(n)]
    for k, w in enumerate(wires):
        for to in {int(d)-S for d in b.edges[b.offset[w]:b.offset[w+1], 0] if d >= S and d-S != k}: need[k] += 1; used[to].append(k)
    ready, order = [k for k in range(n) if not need[k]], []
    heapq.heapify(ready)
    while ready:
        k = heapq.heappop(ready); order.append(k)
        for u in used[k]:
            need[u] -= 1
            if not need[u]: heapq.heappush(ready, u)
    return order if len(order) == n else list(range(n))   # wires that name each other keep their places
def batch(i, js):
    b = sets[i]; a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None]); whole = relation.attach(packs[i], js, a, b.batch(js))
    if ordered:
        L = whole[2].shape[1]-S; order = np.tile(np.arange(L), (len(js), 1))
        for m, j in enumerate(js): o = by_dependency(b, j); order[m, :len(o)] = o
        model.order = torch.as_tensor(order[a], device='cuda')
    return a, whole
def from_whole(state, y): return model.whole[torch.arange(len(y), device=y.device), y[:, 1]] if middle == 'wide' else state
def loss(b):
    model.now, model.links = b[4][:, 1], b[1][1]
    if way == 'pick': return f.loss(model, b, torch.ones(len(b[4]), device='cuda'))
    if way == 'pieces':
        enc, inp, types, a, y = b; o, v = model(model.embed(*enc), inp, types, a, y[:, 1], y[:, 2], previous=y[:, 3:-1])
        with torch.autocast('cuda', enabled=False):
            v, parts = model.pieces(model.asked, enc, inp[0], S, a, inp[1], y, v.float()); given = y[:, 3:] >= 0
            return nn.functional.cross_entropy(o.float(), y[:, 2])+nn.functional.cross_entropy(v[given], y[:, 3:][given], reduction='sum')/len(y)+parts/4
    enc, inp, types, a, y = b; _, _, state, cells, _ = model(model.embed(*enc), inp, types, a, y[:, 1], y[:, 2], previous=y[:, 3:-1], training_features=True); state = from_whole(state, y)
    with torch.autocast('cuda', enabled=False):
        code = model.calls.codes(enc, inp[0], S, a, inp[1]); said = model.calls.said(state.float(), cells.float(), code, y, S); wanted = model.calls.target(y, code, a)
        near = (1-nn.functional.cosine_similarity(said, wanted, dim=-1)).mean()
        if way not in ('sharp', 'tied'): return near
        o, v = model.calls.clean(said, code, a, y[:, 2]); times = model.calls.sure.exp(); ok = allowed(types, a, y, y[:, 2], v.shape[2]); given = y[:, 3:] >= 0
        args = nn.functional.cross_entropy(v.masked_fill(~ok, -1e4)[given]*times, y[:, 3:][given], reduction='sum')/len(y)
        return near+nn.functional.cross_entropy(o*times, y[:, 2])+args

def measure(chosen, full=False):
    """Each decision given the right ones before it. margin: how far the tool, and each argument, stood before the next best; the least of them."""
    model.eval(); by = defaultdict(list); R = defaultdict(list); replies = 0
    for i, j in chosen: by[i].append(j)
    for i, js in sorted(by.items()):
        js = np.sort(np.array(js))
        for n in range(0, len(js), 12):
            some = js[n:n+12]; aa, (enc, inp, types, a, y) = batch(i, some)
            with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                model.now, model.links = y[:, 1], inp[1]; table = model.embed(*enc); o, v, state, cells, _ = model(table, inp, types, a, y[:, 1], y[:, 2], previous=y[:, 3:-1], training_features=True); state = from_whole(state, y)
            with torch.no_grad():
                if way == 'pieces': v, _ = model.pieces(model.asked, enc, inp[0], S, a, inp[1], y, v.float())
                if way in ('pick', 'pieces'): o, v = o.float().log_softmax(-1), v.float().masked_fill(v <= -9e3, -torch.inf).log_softmax(-1).nan_to_num(-torch.inf)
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

used = [p for k, p in model.named_parameters() if way in ('pick', 'pieces') or not k.startswith(('op.', 'role.', 'query.', 'previous.', 'earlier.') if way == 'copied' else ('op.', 'role.', 'query.', 'keys.', 'previous.', 'earlier.'))]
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
