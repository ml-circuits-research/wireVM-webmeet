"""calls.py: the way out of wireVSA (owner, 27 December 2026, 07:30). The policy writes the call as the vector of its own wire, TYPE*tool + KEY*value,
and the vector is cleaned by likeness, in this order: the tool among all tools; then each key of its schema, among the values that the schema allows.

    @t2 tool.draw-set target=$obj3 property=$p.shape value=$literal.star      TYPE*tool.draw-set + TARGET*HOLE2 + PROPERTY*shape + VALUE*star

What a wire puts in a pair: its text, for a wire that only carries one (vm.value; a name is P1, P2 already); a fixed code of its own, for a wire known to every
message; and for any other a hole, counted from 1 among the wires of its class in the message. A value is not written anew: for each key, attention over the
allowed wires says which one holds it, asked with the state, the code of the key and the exact vector of the call as far as it is cleaned; its value is unbound,
cleaned, and bound to the key. With WIRES=holes the wires on the way in are written by the same rule: KEY*what $x puts in a pair, and WIRE*hole for the wire itself. The trials that led here: tools/simulation/vsa-calls. The page does the same in models/wireVSA/calls.mjs."""
import json
import numpy as np, torch
from torch import nn
import algebra

class Values:
    """What every wire of the packs puts in a pair of a call."""
    def __init__(self, menu, positions, holes=False):
        self.inside = holes; self.S, self.D, self.classes, self.most, self.seeds = menu['constants'], menu['dim'], len(menu['domain'][0][0]), positions, []
        self.text = [h for h, name in ((algebra.seed_of('r'+json.dumps([*name, 0], separators=(',', ':'), ensure_ascii=False)), name) for name in json.loads(algebra.table.read_text())) if name[:2] == ['vm.value', 'text']]
        assert len(self.text) >= 1
    def add(self, b, atoms, sizes):
        wire = np.repeat(np.arange(len(sizes)), sizes); own = np.isin(atoms[:, 0], self.text); value = np.zeros(len(sizes), np.int64); value[wire[own]] = atoms[own, 1]
        known = value[1:self.S+1]; value[1:self.S+1] = np.where(known == 0, [algebra.seed_of(f'vKNOWN {k}') for k in range(self.S)], known); b.value = value; self.seeds.append(np.unique(value))
        if self.inside:
            one = algebra.keys(); linked = np.isin(atoms[:, 0], list(one)) & (atoms[:, 1] == algebra.seed_of('vreference')); assert (np.bincount(wire[linked], minlength=len(sizes)) == np.diff(b.offset)).all()
            b.key = np.array([one[h] for h in atoms[linked, 0].tolist()], np.int64); self.seeds.append(np.unique(b.key))
    def ready(self, sets, device):
        holes = np.array([[algebra.seed_of(f'vHOLE {c} {k}') for k in range(1, self.most+1)] for c in range(self.classes)], np.int64)
        self.all = np.unique(np.concatenate((*self.seeds, holes.ravel(), [0, algebra.seed_of('rwire')]))); self.holes = np.searchsorted(self.all, holes); self.table = torch.from_numpy(algebra.atoms_of(self.all, self.D)).to(device)
        for b in sets:
            b.blank = b.value == 0; b.value = np.searchsorted(self.all, b.value)
            if self.inside: b.key = np.searchsorted(self.all, b.key); b.sizes = b.sizes+np.diff(b.offset)+b.blank; b.sizes[1:self.S+1] += 1; b.to = np.asarray(b.edges[:, 0]).astype(np.int64)
        self.own = self.table[int(np.searchsorted(self.all, algebra.seed_of('rwire')))].float()
    def of(self, b, js):
        """For each message, the place in the table of what its constants and its wires put in a pair."""
        n = b.lens[js]; L = int(n.max()); grid = np.arange(L); there = grid < n[:, None]; w = np.where(there, b.wire[np.where(there, b.starts[js, None]+grid, 0)], 0)
        blank = there & b.blank[w]; kind = np.where(blank, b.types[w], -1); number = np.zeros(w.shape, np.int64)
        for c in np.unique(kind[blank]): m = kind == c; number[m] = (np.cumsum(m, 1)-1)[m]
        now = np.where(blank, self.holes[np.maximum(kind, 0), number], np.where(there, b.value[w], np.searchsorted(self.all, 0)))
        self.cells = w, there, blank, now
        return torch.from_numpy(np.concatenate((np.tile(b.value[1:self.S+1], (len(js), 1)), now), 1)).to(self.table.device)
    def numbered(self, b, whole):
        """After of: the batch with KEY*what $x puts for every link, and WIRE*its own for every wire that carries no text and every known one."""
        (w, there, blank, now), (_, inputs, types, at, y) = self.cells, whole; device = self.table.device; T = lambda x: torch.from_numpy(np.ascontiguousarray(x)).to(device); S = self.S; consts = np.arange(S+1); assert inputs[0].shape == w.shape
        every = np.concatenate((consts, w.ravel())); new = b.vectors[torch.from_numpy(every)].to(device).float(); start = b.offset[every]; many = b.offset[every+1]-start; many[S+1:][~there.ravel()] = 0
        cell = np.repeat(np.arange(len(every)), many); e = np.repeat(start-(np.cumsum(many)-many), many)+np.arange(many.sum()); to = b.to[e]; row = np.maximum(cell-S-1, 0)//w.shape[1]
        put = np.where(to < S, b.value[np.minimum(to, S-1)+1], now[row, np.maximum(to-S, 0)]); assert (to[cell <= S] < S).all()
        own = np.concatenate((np.arange(1, S+1), S+1+np.flatnonzero(blank.ravel()))); mine = np.concatenate((b.value[1:S+1], now.ravel()[np.flatnonzero(blank.ravel())])); cell, key, put = T(cell), T(b.key[e]), T(put)
        for m in range(0, len(cell), 65536): new.index_add_(0, cell[m:m+65536], (self.table[key[m:m+65536]]*self.table[put[m:m+65536]]).float())
        new.index_add_(0, T(own), self.own*self.table[T(mine)].float()); ids = np.where(there, S+1+np.arange(w.size).reshape(w.shape), 0)
        return (new, torch.zeros(len(every), 0, dtype=torch.long, device=device), T(b.sizes[every])), (T(ids), *inputs[1:]), types, at, y

def written(base):
    """The policy `base` with this way out. It reads the wires as `base` does, whose reading it may be begun from."""
    class WireVSA(base):
        mode = 'wireVSA'
        def __init__(self, menu, roles):
            super().__init__(menu, roles); W = self.op.in_features
            del self.op, self.role
            self.write = nn.Linear(W, menu['dim'])                                   # the first pair of the call, not clean
            self.before, self.key = nn.Linear(menu['dim'], W), nn.Linear(menu['dim'], W)   # the call as far as it is cleaned; the key that is asked for
            self.query = nn.Sequential(nn.Linear(3*W, 2*W), nn.GELU(), nn.Linear(2*W, W))
            # From the clean value of a key, HOLE2, the wire that it names is looked up, and what stands in it is told to the question of every later key.
            self.named = nn.ModuleList(nn.Linear(W, W, bias=False) for _ in range(self.arity-1))
            for m in self.named: nn.init.zeros_(m.weight)
            code = lambda texts: torch.from_numpy(algebra.atoms_of([algebra.seed_of(t) if t else 0 for t in texts], menu['dim'])).float()
            self.register_buffer('kind', code(['rtype'])[0], persistent=False); self.register_buffer('tools', code(['v'+(o or 'STOP') for o in menu['ops']]), persistent=False)
            self.register_buffer('slots', torch.stack([code([f'r{json.dumps([o, k, "ref", 0], separators=(",", ":"))}' for k in ks]+['']*(self.arity-len(ks))) for o, ks in zip(menu['ops'], menu['slots'])]), persistent=False)
        def forward(self, table, inputs, types, batch, steps, actions=None, previous=None):
            """The tools by their likeness, and for each key of the chosen tool its question to every allowed wire. self.values: what each wire puts in a pair."""
            from common.training.policy import propagate
            ids, graph = inputs; S, D = self.constants, self.kind.numel(); W = self.keys.in_features; assert not getattr(self, 'marks', False) and actions is not None and previous is not None
            x = propagate(torch.cat((table[1:S+1].expand(len(batch), -1, -1), table[ids[batch]]), 1), graph, self.messages, self.passes, None)
            features, wires = self.represent(x[:, S:]); rows = torch.arange(len(steps), device=x.device); state = features[rows, steps]; keys = self.keys(torch.cat((x[:, :S], wires), 1))
            allowed = self.domain[actions].gather(2, types[batch, None, :].expand(-1, self.arity, -1).long())
            if self.current_slots is not None: allowed[:, :, :S] &= ~self.current_slots[actions, :, None]
            allowed &= torch.arange(keys.shape[1], device=x.device)[None, None] < (S+steps[:, None, None])
            with torch.autocast(x.device.type, enabled=False):
                state, keys = state.float(), keys.float(); first = self.write(state); tools = (first*self.kind) @ self.tools.T/D**.5; slots = self.slots[actions]; held = self.values[batch]
                put = self.codes[held.gather(1, previous.clamp_min(0))].float()*(previous >= 0).unsqueeze(-1); pairs = slots[:, :-1]*put
                call = torch.cat(((self.kind*self.tools[actions])[:, None], pairs), 1).cumsum(1); call = nn.functional.normalize(call, dim=-1)*D**.5
                wires = keys[rows[:, None], previous.clamp_min(0)]*(previous >= 0).unsqueeze(-1); key = self.key(slots)
                for away, m in enumerate(self.named, 1): key = torch.cat((key[:, :away], key[:, away:]+m(wires[:, :wires.shape[1]+1-away])), 1)
                asked = self.query(torch.cat((state[:, None].expand(-1, self.arity, -1), self.before(call), key), -1))
                scores = (torch.bmm(asked, keys.transpose(1, 2))/W**.5).masked_fill(~allowed, -1e4)
            self.kept = dict(first=first, scores=scores, held=held, allowed=allowed, slots=slots, actions=actions)
            return tools, scores
        def cleaned(self):
            """After forward: for each key the value unbound from the wires and cleaned; of several wires that hold it, the one the attention looked at most."""
            k = self.kept; code = self.codes[k['held']].float(); value = nn.functional.normalize(torch.bmm(k['scores'].softmax(-1), code), dim=-1)*self.kind.numel()**-.5
            best = k['held'].gather(1, torch.bmm(value, code.transpose(1, 2)).masked_fill(~k['allowed'], -1e4).argmax(-1))
            return k['scores'].masked_fill(k['held'][:, None] != best[..., None], -1e4), value
        def taught(self, enc, inputs, types, batch, y):
            """The loss. Two wires with the same text are the same value; the vector of the whole call is drawn to that of its wire."""
            tools, scores = self(self.embed(*enc), inputs, types, batch, y[:, 1], y[:, 2], previous=y[:, 3:-1]); k = self.kept; given = y[:, 3:] >= 0; gold = y[:, 3:].clamp_min(0)
            with torch.autocast(tools.device.type, enabled=False):
                same = (k['held'][:, None] == k['held'].gather(1, gold)[..., None]) & k['allowed']
                arguments = -scores.log_softmax(-1).masked_fill(~same, -1e4).logsumexp(-1)[given].sum()/len(y); _, value = self.cleaned(); D = self.kind.numel()
                call = nn.functional.normalize(k['first'], dim=-1)+(value*D**.5*k['slots']*given.unsqueeze(-1)).sum(1)
                wire = self.kind*self.tools[y[:, 2]]+(k['slots']*self.codes[k['held'].gather(1, gold)].float()*given.unsqueeze(-1)).sum(1)
                return (1-nn.functional.cosine_similarity(call, wire, dim=-1)).mean()+nn.functional.cross_entropy(tools, y[:, 2])+arguments
    return WireVSA
