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
        With _apart, for sharp, the code of a wire that the call is cleaned against keeps what tells it from the others: a pair KEY*value weighs by how rare it
        is among the wires, and what all the wires allowed in a slot have in common is taken out before the likeness (owner, 27 December)
        With _s7 or another number, another order of the rows and another beginning
WAY     pick    a tool out of 74 or STOP, and a pointer to a wire for each argument: the policies of today
        vector  one VSA vector for the whole call, TOOL*tool + the sum of slot*argument, cleaned by likeness under the schema of the tool
        placed  as vector, and the code of a wire also holds its place in the sequence, so two equal wires differ
        linked  as vector, and the code of a wire also holds the wires it is linked with, each bound to the kind of the link,
                three links away; no place: SOP Lang says by its links what depends on what, so the order does not count (owner)
        tied    as sharp, with what a wire says and the wires it is linked with joined by BIND and not by a sum (review of 26 December, 23:11)
        wire    with _holes: the vector of the call is the vector of its own wire, KEY*value for every key and TYPE*tool, written as on the way in. See
                holes.py, where the form agreed with the owner on 27 December stands with an example. With _unbind a value of the message is not written
                anew: attention says which wire holds it, UNBIND takes it out of the vector of that wire, BIND puts it under a key of the call. With _steps the tool is cleaned first and put back, then each key of its
                schema is asked for with the exact vector of the call as written so far, over the wires that the schema allows. With _first the fit cleans as use does: the tool from TYPE*tool alone, each value from what was
                unbound for its key, and only then is all of it added. With _exact what UNBIND gives is cleaned before it is
                bound again: the value itself, as every wire of the message is there to be read. To tell the way in from the way out: _plain writes the call so but reads
                the wires as wireVSS does, a $ being only `reference`, and _holes with pick reads the holes and points at a wire. With _told the fit is told which wires hold the right
                value, and the tool by its likeness as it is, not scaled to one; what is cleaned, and how, stays the same; `holes.py check` prints and decodes it
PASSES 0 is a trial of thirty steps. No arm has a table of words beside the vector.
                With _texts a text of the message is a numbered hole too, as every other wire: the code of a text never met is a random vector that no
                policy can write, a hole is one of a short list (27 December, after the owner's question whether wireVSA still predicts a point)
                With _shuffled the holes of a message are numbered by lot in the fit, so that every number is met as often and what is learned is to
                copy the number of a wire, not to know some numbers by heart (27 December, 12:10)
                With _learned the call is still one vector written at once, TYPE*tool + KEY*code, and cleaned by likeness, but the code of a wire is not a random
                one: it is what the policy made of that wire while it read the message (27 December, 12:20)
                With _words the policy reads the words of the message, each with what DistilBERT makes of it and its place, and not its syntax: textVSA, see text.py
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
assert middle in ('sum', 'bound', 'wide', 'asked', 'graph', 'blocks', 'blocks1', 'blocks2') and not (middle == 'wide' and way == 'pick') and way in ('pick', 'vector', 'placed', 'linked', 'copied', 'sharp', 'tied', 'pieces', 'wire'); mode = 'wireVSS' if middle.startswith('blocks') else 'toolVSS'; smoke = passes == 0; passes = max(passes, 1)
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
lots = np.random.default_rng(seed+1); holes = 'holes' in tags; plain = 'plain' in tags; assert holes or way != 'wire'; keyed = 'once' in tags; assert not (keyed and way == 'tied'); apart = 'apart' in tags; assert not apart or keyed and way == 'sharp'; named = {h: (kind, key, held) for kind, key, held, n, h in json.loads((here/'keys.json').read_text())} if keyed else {}
if keyed and (plain or not holes):   # holes.py writes the same form, and the holes with it
    held_by = []
    # TYPE*type + SOURCE*source + for every key KEY*value and VALUE*value, a link as KEY*reference, and KEY*NUMBER n where the key is repeated (owner, 26 December,
    # 23:30). Without ADDRESS*session, once for the wire and once more for every link, which says nothing and grows with the square of the links.
    for b, name in zip(sets, packs):
        with np.load(runs/name/'input4.npz') as z: pairs = z['atoms']
        wire = np.repeat(np.arange(len(b.sizes)), b.sizes); keep = pairs[:, 0] != seed_of('raddress'); wire, pairs = wire[keep], pairs[keep].astype(np.int64)
        old, where = np.unique(pairs[:, 0], return_inverse=True); one = np.array([seed_of('r'+json.dumps([*named[h], 0], separators=(',', ':'))) if h in named else h for h in old.tolist()], np.int64); pairs[:, 0] = one[where]
        (rows, count) = np.unique(np.stack((wire[np.isin(where, [k for k, h in enumerate(old.tolist()) if h in named])], pairs[np.isin(where, [k for k, h in enumerate(old.tolist()) if h in named]), 0])), axis=1, return_counts=True); many = count > 1
        reference = seed_of('vreference'); linked = pairs[:, 1] == reference; first = np.ones(len(pairs), bool); same = np.unique(np.stack((wire[linked], pairs[linked, 0])), axis=1, return_index=True)[1]; first[linked] = False; first[np.flatnonzero(linked)[same]] = True
        wire = np.concatenate((wire[first], rows[0, many])); pairs = np.concatenate((pairs[first], np.stack((rows[1, many], [seed_of(f'vNUMBER {n}') for n in count[many]]), 1) if many.any() else pairs[:0]))
        if apart: held_by.append((wire, pairs))
        (keys, k), (values, v) = (np.unique(pairs[:, c], return_inverse=True) for c in (0, 1)); A, V = (torch.from_numpy(atoms_of(s)).cuda() for s in (keys, values)); whole = torch.zeros(len(b.sizes), menu['dim'], device='cuda')
        for m in range(0, len(wire), 65536): at = slice(m, m+65536); whole.index_add_(0, torch.from_numpy(wire[at]).cuda(), (A[torch.from_numpy(k[at]).cuda()]*V[torch.from_numpy(v[at]).cuda()]).float())
        b.vectors = whole.to(b.vectors.dtype); b.written = b.sizes; b.sizes = np.maximum(np.bincount(wire, minlength=len(b.sizes)), 1).astype(b.sizes.dtype); del whole, A, V
    if apart:
        joined = [np.unique((p[:, 0].astype(np.uint64) << np.uint64(32)) | p[:, 1].astype(np.uint64), return_inverse=True, return_counts=True) for _, p in held_by]
        pair, at_all = np.unique(np.concatenate([u for u, _, _ in joined]), return_inverse=True); wires = sum(len(b.sizes) for b in sets); often = np.bincount(at_all, np.concatenate([c for _, _, c in joined])); weigh = np.log(wires/often).clip(.05)
        for b, (wire, pairs), (u, inv, _) in zip(sets, held_by, joined):
            w = torch.from_numpy(weigh[np.searchsorted(pair, u)][inv]).float().cuda(); (keys, k), (values, v) = (np.unique(pairs[:, c], return_inverse=True) for c in (0, 1)); A, V = (torch.from_numpy(atoms_of(s)).cuda() for s in (keys, values)); code = torch.zeros(len(b.sizes), menu['dim'], device='cuda')
            for m in range(0, len(wire), 65536): at = slice(m, m+65536); code.index_add_(0, torch.from_numpy(wire[at]).cuda(), (A[torch.from_numpy(k[at]).cuda()]*V[torch.from_numpy(v[at]).cuda()]).float()*w[at, None])
            code = (nn.functional.normalize(code, dim=-1)*menu['dim']**.5*24).round().clamp(-127, 127).to(torch.int8); b.vectors = torch.cat((b.vectors.clamp(-127, 127).to(torch.int8), code), 1); del code, A, V
    torch.cuda.empty_cache()
beside = 'read' in tags and way == 'pick'   # the policy of today read by the same kinds of value
if holes or beside:
    from holes import Holes; before = [(b.vectors, b.terms, b.sizes) for b in sets]
    kept = Holes(menu, here/'keys.json', atoms_of, seed_of, 'cuda', 'kinds' in tags, 'texts' in tags)
    for b, name in zip(sets, packs):
        if beside or plain: b.sizes = b.written
        with np.load(runs/name/'input4.npz') as z: kept.add(b, z['atoms'], z['edges'], z['offset'])
    kept.ready(); torch.cuda.empty_cache()
    if beside or plain:
        for b, (b.vectors, b.terms, b.sizes) in zip(sets, before): pass
    del before
told = None
if 'words' in tags:
    from text import Words
    assert ordered and (way == 'pick' and not holes or way == 'wire' and plain and 'learned' in tags)   # the words in, and out a pointer or the one vector of the call
    told = Words(menu['constants'], menu['dim'], atoms_of, seed_of, 'bare' if 'bare' in tags else 'table' if 'table' in tags else 'whole', 'modern' in tags, never=next(c for c in range(len(menu['domain'][0][0])) if not any(row[c] for tool in menu['domain'] for row in tool)), direct='direct' in tags, only='only' in tags); lost = sum(told.add(b, runs/name, ids[i], 'beside' in tags) for i, (b, name) in enumerate(zip(sets, packs)))
    mine = [set() for _ in sets]; [mine[i].add(j) for i, j in train]; told.ready(mine); del mine; torch.cuda.empty_cache(); print(dict(words=sum(len(b.said['cell']) for b in sets), textsNotFound=lost, wiresTakenOut=sum(int(b.said['gone'].sum()) for b in sets), of=sum(int(b.lens.sum()) for b in sets)), flush=True)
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
        known = enc[0][:, self.D:].float() if way == 'tied' else nn.functional.normalize(enc[0][:, self.D:].float(), dim=-1)*self.D**.5 if apart else torch.sign(enc[0].float()*2+self.even); cells = torch.cat((torch.arange(1, S+1, device=ids.device).expand(len(ids), -1), ids), 1); c = known[cells]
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
        if apart: arguments = nn.functional.normalize(arguments-self.common(code)[0], dim=-1)*self.D**.5
        return self.tool*self.ops[y[:, 2]] + (self.slots[self.slot[y[:, 2]]]*arguments*given).sum(1)
    def common(self, code):
        """What the wires allowed in each slot have in common, and how much is left of every wire without it. A slot with one wire keeps it whole."""
        n = self.ok.sum(2, keepdim=True); m = torch.bmm(self.ok.float(), code)/n.clamp_min(1)*(n > 1)
        left = ((code**2).sum(-1)[:, None]-2*torch.bmm(m, code.transpose(1, 2))+(m**2).sum(-1, keepdim=True)).clamp_min(1e-4*self.D).sqrt(); return m, left
    def clean(self, vector, code, a, tools):
        """Likeness of the tools, and of everything on the board under each slot of the given tools."""
        v = nn.functional.normalize(vector, dim=-1)*self.D**-.5
        if apart:
            m, left = self.common(code); q = v[:, None]*self.slots[self.slot[tools]]
            return (v*self.tool) @ self.ops.T, (torch.bmm(q, code.transpose(1, 2))-(q*m).sum(-1, keepdim=True))/left*self.D**.5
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
class Wired(nn.Module):
    """The call as one vector in the form of its own wire. Codes are fixed; the only learned part is the matrix that writes the vector."""
    def __init__(self):
        super().__init__(); self.D = menu['dim']; self.learn = 'learned' in tags; self.write = nn.Sequential(nn.Linear(FROM, 768), nn.GELU(), nn.Linear(768, self.D)) if self.learn else nn.Linear(FROM, self.D); self.sure = nn.Parameter(torch.tensor(3.)); self.heads = max(map(len, menu['slots'])) if 'unbind' in tags else 0
        self.steps, self.alone, self.exact, self.parts = 'steps' in tags, 'first' in tags, 'exact' in tags, None
        if self.learn: self.point = nn.Linear(192, self.D); assert not self.heads and not self.steps
        if self.steps: self.before, self.key, self.ask = nn.Linear(self.D, 192), nn.Linear(self.D, 192), nn.Sequential(nn.Linear(FROM+384, 384), nn.GELU(), nn.Linear(384, 192))
        elif self.heads: self.ask, self.under = nn.Linear(FROM, self.heads*192), nn.Linear(FROM, self.heads*self.D)
        # _named: from the clean value of a key, HOLE2, the wire that it names is looked up, and what stands in it is told to the question of every later
        # key. HOLE2 alone is a number; wireVSS is told the wire itself (previous, earlier).
        self.named = nn.ModuleList(nn.Linear(192, 192, bias=False) for _ in range(self.heads-1)) if 'named' in tags else None
        for m in self.named or (): nn.init.zeros_(m.weight)
    def told_of(self, cells, y):
        wires = cells[torch.arange(len(y), device=y.device)[:, None], y[:, 3:].clamp_min(0)]*(y[:, 3:] >= 0).unsqueeze(-1); out = torch.zeros_like(wires)
        for away, m in enumerate(self.named, 1): out[:, away:] = out[:, away:]+m(wires[:, :-away]).to(out.dtype)
        return out
    def codes(self, enc, ids, S, a, graph):
        if self.learn: return nn.functional.normalize(self.point(self.cells.float()), dim=-1)*self.D**.5
        code = kept.values(a)
        if self.heads: self.held, self.rows = (code, slice(None)) if self.exact else (kept.unbound(enc, ids), a)
        return code
    def said(self, state, cells, code, y, S):
        if not self.heads: return self.write(state)
        if self.steps:
            keys = kept.keys[y[:, 2]]; pairs = keys*code[torch.arange(len(y), device=y.device)[:, None], y[:, 3:].clamp_min(0)]*(y[:, 3:] >= 0).unsqueeze(-1)
            written = nn.functional.normalize((kept.type*kept.tools[y[:, 2]])[:, None]+pairs.cumsum(1)-pairs, dim=-1)*self.D**.5
            code_of = self.key(keys)
            if self.named: code_of = code_of+self.told_of(cells, y)
            asked = self.ask(torch.cat((state[:, None].expand(-1, keys.shape[1], -1), self.before(written), code_of), -1))
            self.asks = (torch.bmm(asked, cells.transpose(1, 2))/192**.5).masked_fill(~self.ok, -1e4); which = self.asks.softmax(-1)
            value = torch.bmm(which, self.held[self.rows])
            if self.alone:
                self.parts = nn.functional.normalize(self.write(state), dim=-1), nn.functional.normalize(value, dim=-1); return self.parts[0]+(self.parts[1]*keys).sum(1)
            return self.write(state)+(value*keys).sum(1)
        seen = torch.arange(cells.shape[1], device=y.device)[None] < S+y[:, 1, None]
        which = (torch.bmm(self.ask(state).view(len(y), self.heads, -1), cells.transpose(1, 2))/192**.5).masked_fill(~seen[:, None], -torch.inf).softmax(-1)
        return self.write(state)+(torch.bmm(which, self.held[self.rows])*self.under(state).view(len(y), self.heads, -1)).sum(1)
    def target(self, y, code, a):
        given = (y[:, 3:] >= 0).unsqueeze(-1); values = code[torch.arange(len(y), device=y.device)[:, None], y[:, 3:].clamp_min(0)]
        return kept.type*kept.tools[y[:, 2]]+(kept.keys[y[:, 2]]*values*given).sum(1)
    def clean(self, vector, code, a, tools):
        if self.parts: return (self.parts[0]*self.D**-.5*kept.type) @ kept.tools.T, torch.bmm(self.parts[1]*self.D**-.5, code.transpose(1, 2))
        v = nn.functional.normalize(vector, dim=-1)*self.D**-.5
        return (v*kept.type) @ kept.tools.T, torch.bmm(v[:, None]*kept.keys[tools], code.transpose(1, 2))
if way == 'wire': model.calls = Wired()
elif way not in ('pick', 'pieces'): model.calls = Calls(len(info['roles']))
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
if way == 'tied' or apart: whole_embed = model.embed; model.embed = lambda v, *rest: whole_embed(v[:, :menu['dim']], *rest)
if way == 'pieces': model.pieces = Pieces(); model.query.register_forward_hook(lambda m, i, o: setattr(model, 'asked', o))
if told and told.direct:
    model.meaning = nn.Linear(768, 192, bias=False)
    def embed(vectors, terms, count): assert len(vectors) == len(told.flat); return model.start(model.bundle(vectors.float()*count.float().rsqrt().unsqueeze(-1))+model.meaning(told.flat))
    model.embed = embed
model = model.cuda(); S = menu['constants']
if ordered:
    plainly = model.represent
    def represent(w):
        # The wires after the decision wait at the end, so that the decision reads all that stood before it and nothing else.
        n, L, _ = w.shape; at = torch.arange(L, device=w.device)[None]; now = model.now[:, None]; o = model.order
        rank = torch.where(o < now, at, L+at); rank = torch.where(o == now, torch.full_like(rank, L), rank); rank = torch.where(o > now, 2*L+o, rank)
        if told: rank = torch.where(told.gone[model.rows].gather(1, o), 4*L+rank, rank)   # what is taken out stands after all else: nothing that decides reads it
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
    n = int(b.lens[j]); wires = b.wire[b.starts[j]:b.starts[j]+n]; need, used = [0]*n, [[] for _ in range(n)]; gone = b.said['gone'][b.starts[j]:b.starts[j]+n] if told else None
    for k, w in enumerate(wires):
        if told and gone[k]: continue
        for to in {int(d)-S for d in b.edges[b.offset[w]:b.offset[w+1], 0] if d >= S and d-S != k and not (told and gone[d-S])}: need[k] += 1; used[to].append(k)
    ready, order = [k for k in range(n) if not need[k]], []
    heapq.heapify(ready)
    while ready:
        k = heapq.heappop(ready); order.append(k)
        for u in used[k]:
            need[u] -= 1
            if not need[u]: heapq.heappush(ready, u)
    return order if len(order) == n else list(range(n))   # wires that name each other keep their places
def batch(i, js):
    if holes: kept.draw = lots if 'shuffled' in tags and model.training else None   # the holes are numbered by lot in the fit alone
    b = sets[i]; a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None]); whole = relation.attach(packs[i], js, a, b.batch(js))
    if plain: kept.now, kept.known = torch.from_numpy(np.ascontiguousarray(kept.places(b, js)[3])).cuda(), torch.from_numpy(b.holes['value'][1:S+1]).cuda()
    elif holes: whole = kept.numbered(b, js, whole)
    if told: whole = told.written(b, js, whole); model.rows = torch.from_numpy(a).cuda()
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
        model.calls.cells = cells; code = model.calls.codes(enc, inp[0], S, a, inp[1]); model.calls.ok = allowed(types, a, y, y[:, 2], code.shape[1]); said = model.calls.said(state.float(), cells.float(), code, y, S); wanted = model.calls.target(y, code.detach() if way == 'wire' and model.calls.learn else code, a)
        near = (1-nn.functional.cosine_similarity(said, wanted, dim=-1)).mean()
        if way not in ('sharp', 'tied', 'wire'): return near
        o, v = model.calls.clean(said, code, a, y[:, 2]); times = model.calls.sure.exp(); ok = allowed(types, a, y, y[:, 2], v.shape[2]); given = y[:, 3:] >= 0
        if way == 'wire' and model.calls.steps:   # two wires with the same text are the same value
            text = torch.cat((kept.known.expand(len(kept.now), -1), kept.now), 1)[a]; same = text[:, None] == text.gather(1, y[:, 3:].clamp_min(0))[..., None]; v = (v.masked_fill(~ok, -1e4)*times).log_softmax(-1)
            if 'told' in tags:
                # A likeness taken after the choice hardly corrects a choice that is wrong and sure: what the right wire would have to gain is weighed by how much it was chosen.
                v = model.calls.asks.log_softmax(-1); o, times = (model.calls.write(state.float())*kept.type) @ kept.tools.T.float()/kept.D**.5, 1
            args = -v.masked_fill(~(same & ok), -1e4).logsumexp(-1)[given].sum()/len(y)
        else: args = nn.functional.cross_entropy(v.masked_fill(~ok, -1e4)[given]*times, y[:, 3:][given], reduction='sum')/len(y)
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
                    model.calls.cells = cells; code = model.calls.codes(enc, inp[0], S, a, inp[1]); model.calls.ok = allowed(types, a, y, y[:, 2], code.shape[1]); said = model.calls.said(state.float(), cells.float(), code, y, S); o, v = model.calls.clean(said, code, a, y[:, 2])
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

def check_wires(show='starts162-z'):
    """The form itself, nothing learned: a request printed pair by pair, and the exact vector of every taught call cleaned as the predicted one is."""
    words = json.loads((folders[0]/'shown-words.json').read_text()); words = words if isinstance(words, list) else next(v for v in words.values() if isinstance(v, list) and len(v) > 999)
    said = {seed_of('v'+w): w for w in [*words, *(o or 'STOP' for o in menu['ops']), *(k[0] for k in kept.named.values()), *(f'P{n}' for n in range(1, 9)), *(' '.join(f'P{n}' for _ in range(k)) for n in range(1, 9) for k in (2, 3)), 'found', 'label', 'you', 'a', 'execution', 'input', 'state', 'opaque', 'reference']}
    said |= {seed_of(f'vHOLE {k}'): f'HOLE{k}' for k in range(1, 999)} | {seed_of(f'vHOLE {c} {k}'): f'KIND{c}.HOLE{k}' for c in range(kept.kinds) for k in range(1, 400)} | {seed_of(f'vNUMBER {k}'): f'NUMBER {k}' for k in range(99)}; keys = {seed_of('r'+k): k.upper() for k in ('type', 'source', 'value', 'wire')} | {h: v[1].upper() for h, v in kept.named.items()}
    i = next(i for i, p in enumerate(packs) if 'late/' in p); j = next(j for j, x in enumerate(ids[i]) if x.startswith(show)); b = sets[i]; js = np.array([j]); w, there, blank, code = kept.places(b, js); cell, key, value = kept.pairs(b, w, there, code)
    with np.load(runs/packs[i]/'input4.npz') as z: atoms, sizes = z['atoms'], z['sizes']
    first = np.cumsum(sizes)-sizes; name = lambda s: said.get(int(s), f'"{int(s):x}"'); print('REQUEST', ids[i][j])
    for p in range(w.shape[1]):
        k = w[0, p]; rows = [(int(a), int(c)) for a, c in atoms[first[k]:first[k]+sizes[k]] if int(c) != seed_of('vreference') and int(a) != seed_of('raddress')]
        out = [f'{keys.get(a, hex(a))}*{name(c)}' for a, c in rows]+[f'{keys.get(int(kept.all[q]), "?")}*{name(kept.all[v])}' for c, q, v in zip(cell, key, value) if c == p]; print(f'  {p:3}', *(['WIRE*'+name(kept.all[code[0, p]])] if blank[0, p] else []), '+', ' + '.join(out))
    R = defaultdict(list)
    for i, js in ((i, np.sort(np.array(js))) for i, js in by_pack(check+unseen).items()):
        for n in range(0, len(js), 12):
            a, (enc, inp, types, _, y) = batch(i, js[n:n+12]); value = model.calls.codes(enc, inp[0], S, inp[0].new_tensor(a), inp[1]); model.current_slots = model.current_slots; o, v = model.calls.clean(model.calls.target(y, value, a), value, a, y[:, 2]); ok = allowed(types, torch.as_tensor(a, device='cuda'), y, y[:, 2], v.shape[2])
            if model.calls.heads and not model.calls.exact:
                # UNBIND alone: the value taken out of each wire, against the values of all the wires of its message.
                held, own = model.calls.held, torch.cat((kept.known.expand(len(kept.now), -1), kept.now), 1); own = torch.where(torch.cat((torch.ones_like(own[:, :S], dtype=torch.bool), inp[0] > 0), 1), own, 0)
                near = torch.bmm(held, kept.table[own].float().transpose(1, 2)).masked_fill((own == 0)[:, None], -torch.inf).argmax(-1); R['UNBIND gives back the value of a wire'].append((own.gather(1, near) == own)[:, S:][own[:, S:] > 0])
            v = v.masked_fill(~ok, -torch.inf); given = y[:, 3:] >= 0; gold = y[:, 3:].clamp_min(0); best = v.argmax(-1); at = torch.arange(len(y), device='cuda')[:, None]; same = (value[at, best]*value[at, gold]).sum(-1) > menu['dim']*.999; rival = v.scatter(2, gold[..., None], -torch.inf).max(-1).values
            R['tool'].append(o.argmax(-1) == y[:, 2]); R['the very wire'].append((~given | (best == gold)).all(1)); R['the same value'].append((~given | same).all(1)); R['the nearest wrong value'].append((rival/v.gather(2, gold[..., None])[..., 0])[given & rival.isfinite()].float())
    for k, v in R.items(): v = torch.cat(v).float(); print('EXACT VECTORS', k, len(v), round(100*float(v.mean()), 2) if k != 'the nearest wrong value' else [round(float(x), 2) for x in v.quantile(torch.tensor([.5, .9, .99], device='cuda'))], flush=True)
def by_pack(rows):
    out = defaultdict(list)
    for i, j in rows: out[i].append(j)
    return out
if way == 'wire' and smoke and not {'read', 'search', 'plain', 'learned'} & set(tags): check_wires()
def read_again():
    """Where a fitted `wire` policy goes wrong: its arguments by what they hold, on trained rows and on unseen ones. The tag _read; the fit is not touched."""
    model.load_state_dict(torch.load(out.with_name(out.name.replace('_read', '').replace('-0.json', '-4.pt'))), strict=False); model.eval()
    words = json.loads((folders[0]/'shown-words.json').read_text()); words = words if isinstance(words, list) else next(v for v in words.values() if isinstance(v, list) and len(v) > 999)
    at = lambda names: torch.from_numpy(np.isin(kept.all, [seed_of('v'+x) for x in names])).cuda(); single, name = at(words), at([' '.join([f'P{n}']*k) for n in range(1, 40) for k in range(1, 6)]); hole = torch.zeros(len(kept.all), dtype=torch.bool, device='cuda'); hole[torch.from_numpy(kept.hole).cuda()] = True
    for title, chosen in (('trained', check), ('unseen', unseen)):
        R = defaultdict(list); replies = 0
        for i, js in by_pack(chosen).items():
            js = np.sort(np.array(js))
            for n in range(0, len(js), 12):
                a, (enc, inp, types, aa, y) = batch(i, js[n:n+12])
                with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                    model.now, model.links = y[:, 1], inp[1]; o, points, state, cells, _ = model(model.embed(*enc), inp, types, aa, y[:, 1], y[:, 2], previous=y[:, 3:-1], training_features=True)
                with torch.no_grad():
                    if beside: kept.now = torch.from_numpy(np.ascontiguousarray(kept.places(sets[i], js[n:n+12])[3])).cuda(); kept.known = torch.from_numpy(sets[i].holes['value'][1:S+1]).cuda()
                    code = None if beside else (setattr(model.calls, 'cells', cells), model.calls.codes(enc, inp[0], S, aa, inp[1]))[1]; which = torch.cat((kept.known.expand(len(kept.now), -1), kept.now), 1)[aa]; ok = allowed(types, aa, y, y[:, 2], points.shape[2])
                    if not beside: model.calls.ok = ok
                    o, v = (o, points.float()) if beside else model.calls.clean(model.calls.said(state.float(), cells.float(), code, y, S), code, aa, y[:, 2]); v = v.masked_fill(~ok, -torch.inf)
                    given = y[:, 3:] >= 0; gold = y[:, 3:].clamp_min(0); at_row = torch.arange(len(y), device='cuda')[:, None]; want, got = which[at_row, gold], which[at_row, v.argmax(-1)]; right = want == got; number = torch.zeros(len(kept.all), device='cuda'); number[torch.from_numpy(kept.hole).cuda()] = 1+torch.arange(len(kept.hole), device='cuda').float() % kept.most; wrong = np.zeros(len(js[n:n+12]), bool); np.logical_or.at(wrong, aa.cpu().numpy(), ~((o.argmax(-1) == y[:, 2]) & (~given | right).all(1)).cpu().numpy()); replies += int((~wrong).sum()); m = given & hole[want] & (gold >= S); R['holes'].append(torch.stack((right[m].float(), number[want][m]))); many = ok.sum(2); like = v.gather(2, gold[..., None])[..., 0]; rank = (v > like[..., None]).sum(2)
                    kind = torch.where(gold < S, 0, torch.where(hole[want], 1, torch.where(name[want], 2, torch.where(single[want], 3, 4))))
                    for k in range(5): m = given & (kind == k); R[k].append(torch.stack((right[m].float(), (rank[m] < 3).float(), many[m].float(), like[m])))
        print('READ', title, 'whole requests, two wires with the same text being the same value: %.1f' % (100*replies/len(chosen)), flush=True); h = torch.cat(R['holes'], 1)
        for low, high in ((1, 3), (4, 10), (11, 30), (31, 60), (61, 100), (101, 999)): m = (h[1] >= low) & (h[1] <= high); print('READ', title, f'holes {low} to {high}:', int(m.sum()), 'right %.1f' % (100*h[0][m].mean()) if m.any() else '', flush=True)
        for k, label in enumerate(('known to every message', 'a hole: a node, a result', 'a name of the message (P1)', 'one word of the message', 'several words of the message')): r = torch.cat(R[k], 1); print('READ', title, label, r.shape[1], *(['right %.1f, among the first three %.1f, allowed %.0f, likeness of the right one %.2f' % (100*r[0].mean(), 100*r[1].mean(), r[2].mean(), r[3].mean())] if r.shape[1] else []), flush=True)
def search():
    """The owner's question of 27 December: are the random vectors far enough apart, and does it help to try several tools, fill in each by its schema and
    keep the call that leaves the least of the predicted vector unexplained? Nothing is given but the calls before: every argument is the one just cleaned."""
    A = kept.tools.float()/kept.D**.5; K = kept.keys.float()/kept.D**.5; use = [(o, s) for o, ks in enumerate(menu['slots']) for s in range(len(ks))]; K = torch.stack([K[o, s] for o, s in use]); H = kept.table[torch.from_numpy(kept.hole[np.arange(len(kept.hole)) % kept.most < 40]).cuda()].float()/kept.D**.5
    for name, X in (('tools', A), ('keys of the calls', K), ('holes', H[:2000]), ('tools and keys', torch.cat((A, K)))): C = (X @ X.T).fill_diagonal_(0).abs(); print('ATOMS', name, len(X), 'the most alike two %.3f' % C.max(), 'typical %.3f' % C[C > 0].median(), 'by chance %.3f' % (kept.D**-.5*.674), flush=True)
    model.load_state_dict(torch.load(out.with_name(out.name.replace('_search', '').replace('-0.json', '-4.pt'))), strict=False); model.eval(); full = torch.tensor([len(ks) for ks in menu['slots']], device='cuda'); most = 8
    for title, chosen in (('trained', check), ('unseen', unseen)):
        R = defaultdict(list); whole = defaultdict(int)
        for i, js in by_pack(chosen).items():
            js = np.sort(np.array(js))
            for n in range(0, len(js), 12):
                a, (enc, inp, types, aa, y) = batch(i, js[n:n+12]); B = torch.arange(len(y), device='cuda')
                with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                    model.now, model.links = y[:, 1], inp[1]; _, _, state, cells, _ = model(model.embed(*enc), inp, types, aa, y[:, 1], y[:, 2], previous=y[:, 3:-1], training_features=True)
                with torch.no_grad():
                    state, cells = state.float(), cells.float(); calls = model.calls; code = calls.codes(enc, inp[0], S, aa, inp[1]); text = torch.cat((kept.known.expand(len(kept.now), -1), kept.now), 1)[aa]; width = code.shape[1]; times = calls.sure.exp()
                    first = calls.write(state) if calls.steps else calls.said(state, cells, code, y, S); tools = (nn.functional.normalize(first, dim=-1)*kept.D**-.5*kept.type) @ kept.tools.T; some = tools.topk(most).indices; gold = text.gather(1, y[:, 3:].clamp_min(0)); given = y[:, 3:] >= 0; found = []
                    for k in range(most):
                        z = y.clone(); z[:, 2] = some[:, k]; z[:, 3:] = -1; used = torch.arange(z.shape[1]-3, device='cuda')[None] < full[z[:, 2], None]; ok = calls.ok = allowed(types, aa, z, z[:, 2], width); say = tools.mul(times).log_softmax(-1)[B, z[:, 2]]
                        for s in range(z.shape[1]-3):
                            if s == 0 or calls.steps: said = calls.said(state, cells, code, z, S); v = calls.clean(said, code, aa, z[:, 2])[1].masked_fill(~ok, -1e4)
                            at = v[:, s].argmax(-1); m = used[:, s]; z[m, 3+s] = at[m]; say = say+torch.where(m, (v[:, s]*times).log_softmax(-1)[B, at], 0.)
                        lack = (used & ~ok.any(2)).any(1); u = used.unsqueeze(-1); made = kept.type*kept.tools[z[:, 2]]+(kept.keys[z[:, 2]]*code[B[:, None], z[:, 3:].clamp_min(0)]*u).sum(1); if_all = calls.said(state, cells, code, z, S) if calls.steps else said
                        same = (z[:, 2] == y[:, 2]) & (~given | (text.gather(1, z[:, 3:].clamp_min(0)) == gold)).all(1); found.append((nn.functional.cosine_similarity(if_all, made, dim=-1).masked_fill(lack, -9), say.masked_fill(lack, -1e6), same, z[:, 2] == y[:, 2]))
                    rest, say, same, tool = (torch.stack(x, 1) for x in zip(*found))
                    ways = {'one tool, the most alike': torch.zeros(len(y), dtype=torch.long, device='cuda')} | {f'{w} of {k} tools': q[:, :k].argmax(1) for k in (3, most) for w, q in (('least rest', rest), ('most likely whole', say))}
                    for name, pick in ways.items():
                        right = same[B, pick]; R[name].append(torch.stack((right, tool[B, pick]))); bad = np.zeros(len(js[n:n+12]), bool); np.logical_or.at(bad, a, ~right.cpu().numpy()); whole[name] += int((~bad).sum())
                    R[f'the right call is among the {most}'].append(torch.stack((same.any(1), tool.any(1)))); R['explained'].append(rest[:, 0]); R['explained when wrong'].append(rest[:, 0][~same[:, 0]])
        for name, x in R.items():
            if name.startswith('explained'): print('SEARCH', title, name, [round(float(q), 2) for q in torch.cat(x).quantile(torch.tensor([.1, .5, .9], device='cuda'))], flush=True)
            else: x = torch.cat(x, 1).float().mean(1)*100; print('SEARCH', title, name, 'calls %.1f, tool %.1f' % tuple(x.tolist()), *(['whole requests %.1f' % (100*whole[name]/len(chosen))] if name in whole else []), flush=True)
if 'search' in tags: search(); sys.exit()
if 'read' in tags: read_again(); sys.exit()
used = [p for k, p in model.named_parameters() if way in ('pick', 'pieces') or not k.startswith(('op.', 'role.', 'query.', 'previous.', 'earlier.') if way == 'copied' or way == 'wire' and (model.calls.heads or model.calls.learn) else ('op.', 'role.', 'query.', 'keys.', 'previous.', 'earlier.'))]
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
        assert torch.isfinite(value); value.backward()
        if not n:   # a part that the choice reads and the fit leaves as it was born: `keys` of the arms with _unbind until 27 December, 09:24
            mine = {id(p) for p in used}; left = [k for k, p in model.named_parameters() if id(p) not in mine and p.grad is not None and p.grad.abs().sum() > 0]; assert not left, ('read and not fitted', left)
        torch.nn.utils.clip_grad_norm_(used, 1., error_if_nonfinite=True); opt.step(); n += 1
    last = smoke or k == passes; report.append(dict(passes=k, step=n, seconds=round(time.monotonic()-start), loss=round(float(value), 4), trained=measure(check[:300] if smoke else check), unseen=measure(unseen[:300] if smoke else unseen, full=last)))
    print(report[-1], flush=True)
print(dict(peakGiB=round(torch.cuda.max_memory_allocated()/2**30, 1)), flush=True)
if not smoke:
    out.write_text(json.dumps(dict(middle=middle, way=way, trained=len(train), rate=rate, seed=seed, report=report), indent=1)+'\n'); torch.save({k: v.half().cpu() for k, v in model.state_dict().items()}, out.with_suffix('.pt'))
