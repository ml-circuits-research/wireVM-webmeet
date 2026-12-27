"""algebra.py: how a wire becomes a vector and how linked wires are added, for the archives from v40 on (owner, 26 December, 23:30).

A wire is TYPE*type + SOURCE*source + for every key KEY*value and VALUE*value, a link as KEY*reference; a key that the wire repeats has one code
and once more KEY*NUMBER n. A key of another kind of wire has another code. The pair ADDRESS*session, which stood once for the wire and once more
for every link, said nothing and took 43% of the vector of a wire with one link and 82% of one with four or more.
models/common/wires.mjs does the same in the page; models/common/assets/keys.json names the keys for both."""
import functools, heapq, json
from pathlib import Path
import numpy as np, torch
from torch import nn
table = Path(__file__).resolve().parents[3]/'models/common/assets/keys.json'

def seed_of(text):
    h = 2166136261
    for c in text.encode(): h = (h^c)*16777619 & 0xffffffff
    return h or 1
def atoms_of(seeds, dim):
    # encoder.mjs, atomBytes: 32 numbers of plus and minus one from each word; the empty code is zero.
    seeds = np.asarray(seeds); u = seeds.astype(np.uint32)[:, None]^(np.arange(1, dim//32+1, dtype=np.uint32)*np.uint32(0x9e3779b9))
    u = (u^(u >> 16))*np.uint32(0x7feb352d); u = (u^(u >> 15))*np.uint32(0x846ca68b); u ^= u >> 16
    return (np.unpackbits(u.astype('<u4').view(np.uint8).reshape(len(seeds), -1), axis=1, bitorder='little').astype(np.int8)*2-1)*(seeds != 0)[:, None].astype(np.int8)
@functools.lru_cache(None)
def keys():
    """From the code of a key as encoder.mjs makes it, with its place among the repeated ones, up to eighty, to the code of its first place. The names are
    those that the encoder was seen to write over 750 conversations and those of the contracts of the tools; a key that is missing keeps the codes it had."""
    out = {}
    for name in json.loads(table.read_text()):
        code = lambda n: seed_of('r'+json.dumps([*name, n], separators=(',', ':'), ensure_ascii=False))
        for n in range(80): assert code(n) not in out, name; out[code(n)] = code(0)
    return out

def links(pairs):
    """The pairs that are links: a key, and after it the address that it names. A text may be the word "reference" itself, the code of a link."""
    out = np.zeros(len(pairs), bool); out[:-1] = (pairs[:-1, 1] == seed_of('vreference')) & (pairs[1:, 0] == seed_of('raddress')); return out
def bundle(pairs, sizes, dim, device='cuda', references=True):
    """references=False leaves KEY*reference out: calls.py puts KEY*what the link points at in its place, for each message."""
    one = keys(); address, reference = seed_of('raddress'), seed_of('vreference'); wire = np.repeat(np.arange(len(sizes)), sizes)
    keep = pairs[:, 0] != address; link = links(pairs)[keep]; wire, pairs = wire[keep], pairs[keep].astype(np.int64)
    old, where = np.unique(pairs[:, 0], return_inverse=True); named = np.array([h in one for h in old.tolist()])[where]; pairs[:, 0] = np.array([one.get(h, h) for h in old.tolist()], np.int64)[where]
    at = wire.astype(np.int64)*2**32+pairs[:, 0]; held, count = np.unique(at[named], return_counts=True); many = count > 1
    first = np.ones(len(pairs), bool); linked = np.flatnonzero(named & (pairs[:, 1] == reference) if references else link); first[linked] = False
    if references: first[linked[np.unique(at[linked], return_index=True)[1]]] = True
    wire = np.concatenate((wire[first], held[many] >> 32)); pairs = np.concatenate((pairs[first], np.stack((held[many] & 0xffffffff, np.array([seed_of(f'vNUMBER {n}') for n in count[many]], np.int64)), 1)))
    (names, k), (values, v) = (np.unique(pairs[:, c], return_inverse=True) for c in (0, 1)); A, V = (torch.from_numpy(atoms_of(s, dim)).to(device) for s in (names, values)); whole = torch.zeros(len(sizes), dim, device=device)
    for m in range(0, len(wire), 65536):
        part = slice(m, m+65536); whole.index_add_(0, torch.from_numpy(wire[part]).to(device), (A[torch.from_numpy(k[part]).to(device)]*V[torch.from_numpy(v[part]).to(device)]).float())
    return whole.to(torch.int8), np.maximum(np.bincount(wire, minlength=len(sizes)), 1).astype(np.int32)

class Shared(nn.Module):
    """One vector for a key of a kind of wire, and beside it what its first, second or third place learns of its own, from nothing. The archive holds their sum."""
    def __init__(self, own, roles, held=False):
        super().__init__(); one = keys(); place = {k: i+1 for i, k in enumerate(sorted({one[r] for r in roles if r in one}))}; kinds = [0]+[place.get(one.get(r), 0) for r in roles]
        of = torch.tensor([2*k+d if k else 0 for k in kinds for d in (0, 1)]); self.own, self.key = own, nn.Embedding(2*len(place)+2, own.embedding_dim); self.register_buffer('of', of, persistent=False)
        with torch.no_grad():
            # Begun from what the first place knew, so that a fit may go on from an earlier archive. An archive that has this form already (held) keeps
            # what each place learned of its own.
            self.key.weight.zero_()
            for i in reversed(range(len(of))):
                if of[i]: self.key.weight[of[i]] = own.weight[i]
            if held: own.weight[of > 0] -= self.key.weight[of[of > 0]]
            else: own.weight[of > 0] = 0
    @property
    def weight(self): return self.own.weight+self.key.weight[self.of]*(self.of > 0)[:, None]
    def forward(self, i): return self.own(i)+self.key(self.of[i])*(self.of[i] > 0).unsqueeze(-1)

def by_dependency(b, j, S, gone=None):
    """The places of the wires of a row in the order of their dependencies: a wire after every wire it names, and otherwise as they were written.
    A result names only what stood before it, so the order of a request does not change when calls are added. gone: the wires that are taken out (textvsa.py)."""
    n = int(b.lens[j]); wires = b.wire[b.starts[j]:b.starts[j]+n]; need, used = [0]*n, [[] for _ in range(n)]
    for k, w in enumerate(wires):
        if gone is not None and gone[k]: continue
        for to in {int(d)-S for d in b.edges[b.offset[w]:b.offset[w+1], 0] if d >= S and d-S != k and not (gone is not None and gone[d-S])}: need[k] += 1; used[to].append(k)
    ready, order = [k for k in range(n) if not need[k]], []
    heapq.heapify(ready)
    while ready:
        k = heapq.heappop(ready); order.append(k)
        for u in used[k]:
            need[u] -= 1
            if not need[u]: heapq.heappush(ready, u)
    return order if len(order) == n else list(range(n))   # wires that name each other keep their places

def walks(base, graph, codes):
    """What stands one, two and three links from each wire, each apart, weighed by the number of links; nothing goes back to the wire it came from."""
    src, dest, role = graph[:3]; n = len(src); to, fr, kind = torch.cat((src, dest)), torch.cat((dest, src)), torch.cat((2*role, 2*role+1)); back = torch.cat((torch.arange(n, 2*n), torch.arange(n))).to(src.device)
    many = torch.bincount(to, minlength=len(base)).clamp_min(1).float().rsqrt()[:, None]; said, out = base[fr], []
    for k, code in enumerate(codes):
        if k: said = (heard[fr]-said[back])*many[fr]
        said = said*code(kind); heard = torch.zeros(len(base), base.shape[1], dtype=said.dtype, device=base.device).index_add_(0, to, said); out.append(heard*many)
    return out
def links_apart(model, roles, policy):
    """The policy adds the wires one, two and three links away with weights of their own (LINKS=apart). `policy` is the module that holds propagate."""
    model.further = nn.ModuleList(nn.Embedding(2*(len(roles)+1), model.messages.weight.shape[1]) for _ in range(2))
    def propagate(original, graph, messages, passes, late=None): base = original.flatten(0, 1); return (base+sum(walks(base, graph, (messages, *model.further)))).view_as(original)
    policy.propagate = propagate
def read_by_links(model):
    """The wires are read in the order given in model.order (ORDER=links). Those after the decision, model.now, wait at the end, so that the decision reads
    all that stood before it and nothing else. Those in model.gone, taken out of the message (textvsa.py), stand after all of them."""
    plainly = model.represent
    def represent(w):
        n, L, _ = w.shape; at = torch.arange(L, device=w.device)[None]; now = model.now[:, None]; o = model.order
        rank = torch.where(o < now, at, L+at); rank = torch.where(o == now, torch.full_like(rank, L), rank); rank = torch.where(o > now, 2*L+o, rank)
        if getattr(model, 'gone', None) is not None: rank = torch.where(model.gone.gather(1, o), 4*L+rank, rank)
        o = o.gather(1, rank.argsort(1)); back = o.argsort(1); index = o[..., None].expand_as(w)
        state, h = plainly(w.gather(1, index)); index = back[..., None].expand_as(w)
        return state.gather(1, index), h.gather(1, index)
    model.represent = represent
