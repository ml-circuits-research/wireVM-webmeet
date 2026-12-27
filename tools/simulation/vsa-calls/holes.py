"""The form of a wire and of a call agreed with the owner on 27 December 2026, 07:30. One rule for all: pairs KEY*value, added (BUNDLE).

    @t1 tool.draw-find query=$literal.crystal_ledge
        WIRE*HOLE3 + TYPE*tool.draw-find + QUERY*HOLE1
    @d1 draw.outcome by=$t1 status="found" object=$obj3 basis="label"
        WIRE*HOLE4 + TYPE*draw.outcome + BY*HOLE3 + STATUS*found + OBJECT*HOLE2 + BASIS*label
    @t2 tool.draw-set target=$obj3 property=$p.shape value=$literal.star
        TYPE*tool.draw-set + TARGET*HOLE2 + PROPERTY*shape + VALUE*star

TYPE is a key like any other. A key has a code of its own for each type of wire, and a key that the wire repeats also has KEY*NUMBER n. What $x puts in the
pair: where x is a wire that only carries a text (vm.value) its text, a name being a numbered hole already (P1); every other wire is a
numbered hole of this message, the same wherever it is named, and the wire says its own with WIRE*HOLE. With `kinds` the nodes are counted from 1, and so
are the lookups, the results and each other kind that a call may name, every kind with codes of its own; all the wires that no call can name are one more
kind. Counted together, a node of a long message was HOLE80, a code hardly met in training. A wire known to every message, such as a
trait of the profile, has a fixed code. With `texts` (27 December, 11:55) a wire of the message that carries
a text is a hole as well, so all that a call may hold comes from known lists: tools, words known to every message, holes. On the way in a wire also says SOURCE*where it comes from. The call that the policy predicts is
TYPE*tool + KEY*value for its keys: cleaned by likeness, first the tool, then under its schema each key among the values allowed.
usage: holes.py check PACK ROWS.jsonl [ID]     prints the vectors of a request pair by pair, and decodes the exact vector of every taught call"""
import json, sys
from pathlib import Path
import numpy as np, torch
from torch import nn

class Holes:
    def __init__(self, menu, keys, atoms_of, seed_of, device, kinds=False, texts=False):
        self.texts, self.draw = texts, None   # draw: a generator, only in the fit of _shuffled
        self.kinds = 1+max(k for domain in menu['domain'] for k in [len(domain[0])]) if kinds else 1
        self.menu, self.S, self.D, self.device, self.atoms_of, self.seed = menu, menu['constants'], menu['dim'], device, atoms_of, seed_of
        self.named = {h: (kind, key, held) for kind, key, held, _, h in json.loads(Path(keys).read_text())}; self.first = {}
        self.one = lambda h: self.first.setdefault(h, seed_of('r'+json.dumps([*self.named[h], 0], separators=(',', ':'))) if h in self.named else h)
        self.text = {h for h, (kind, key, _) in self.named.items() if (kind, key) == ('vm.value', 'text')}
        self.sets, self.seeds, self.most = [], [np.zeros(0, np.int64)], 0
    def add(self, b, pairs, edges, offset):
        """Everything of a pack that does not depend on the message: the pairs that hold no reference, and for each wire what $ to it puts in a pair."""
        reference, address = self.seed('vreference'), self.seed('raddress'); pairs = pairs.astype(np.int64); wire = np.repeat(np.arange(len(b.sizes)), b.sizes)
        keep = pairs[:, 0] != address; wire, pairs = wire[keep], pairs[keep]; old, where = np.unique(pairs[:, 0], return_inverse=True); pairs[:, 0] = np.array([self.one(h) for h in old.tolist()], np.int64)[where]
        keyed = np.isin(where, [k for k, h in enumerate(old.tolist()) if h in self.named]); linked = keyed & (pairs[:, 1] == reference); assert (np.bincount(wire[linked], minlength=len(b.sizes)) == np.diff(offset)).all()
        (rows, count) = np.unique(np.stack((wire[keyed], pairs[keyed, 0])), axis=1, return_counts=True); many = count > 1; numbers = np.array([self.seed(f'vNUMBER {n}') for n in count[many]], np.int64)
        value = np.zeros(len(b.sizes), np.int64); own = np.isin(old[where], list(self.text)); value[wire[own]] = pairs[own, 1]
        if self.texts: value[self.S+1:] = 0   # a text of the message is a hole too; the wire that carries it says VALUE*its text and WIRE*its hole
        value[1:self.S+1] = np.where(value[1:self.S+1] == 0, [self.seed(f'vKNOWN {k}') for k in range(self.S)], value[1:self.S+1])
        fixed = np.concatenate((wire[~linked], rows[0, many])), np.concatenate((pairs[~linked], np.stack((rows[1, many], numbers), 1)))
        size = np.bincount(fixed[0], minlength=len(b.sizes))+np.diff(offset)+(value == 0); s = dict(fixed=fixed, value=value, size=np.maximum(size, 1), key=pairs[linked, 0], to=edges[:, 0].astype(np.int64), offset=offset)
        self.sets.append((b, s)); b.holes = s; self.seeds += [np.unique(fixed[1]), np.unique(value), np.unique(s['key'])]; self.most = max(self.most, int(b.lens.max()))
    def ready(self):
        menu = self.menu; self.hole = np.array([self.seed(f'vHOLE {k}' if self.kinds == 1 else f'vHOLE {c} {k}') for c in range(self.kinds) for k in range(1, self.most+1)], np.int64); wide = max(map(len, menu['slots']))
        tools = [self.seed('v'+(o or 'STOP')) for o in menu['ops']]; keys = [[self.seed('r'+json.dumps([o, k, 'ref', 0], separators=(',', ':'))) for k in ks]+[0]*(wide-len(ks)) for o, ks in zip(menu['ops'], menu['slots'])]
        self.all = np.unique(np.concatenate((*self.seeds, self.hole, tools, np.ravel(keys), [self.seed('rtype'), self.seed('rwire'), self.seed('rvalue')]))); at = lambda x: torch.from_numpy(np.searchsorted(self.all, x)).to(self.device)
        self.table = torch.from_numpy(np.concatenate([self.atoms_of(self.all[i:i+65536]) for i in range(0, len(self.all), 65536)])).to(self.device); self.table[at(np.array([0]))] = 0   # 0 is no value
        self.said = self.table[at(np.array([self.seed('rvalue')]))[0]].float(); self.type, self.own, self.tools, self.keys = self.table[at(np.array([self.seed('rtype')]))[0]].float(), self.table[at(np.array([self.seed('rwire')]))[0]].float(), self.table[at(np.array(tools))].float(), self.table[at(np.array(keys))].float()
        for b, s in self.sets:
            (wire, pairs) = s.pop('fixed'); whole = torch.zeros(len(b.sizes), self.D, device=self.device); k, v = at(pairs[:, 0]), at(pairs[:, 1]); wire = torch.from_numpy(wire).to(self.device)
            for m in range(0, len(wire), 65536): whole.index_add_(0, wire[m:m+65536], (self.table[k[m:m+65536]]*self.table[v[m:m+65536]]).float())
            b.vectors = whole.to(torch.int16); s['value'], s['key'], s['blank'] = np.where(s['value'] == 0, -1, np.searchsorted(self.all, s['value'])), np.searchsorted(self.all, s['key']), s['value'] == 0; b.terms = b.terms[:, :1]*0
        self.hole = np.searchsorted(self.all, self.hole)
    def places(self, b, js):
        """For the wires of each message: which they are, and the code that $ to them puts in a pair."""
        s = b.holes; n = b.lens[js]; L = int(n.max()); grid = np.arange(L); there = grid < n[:, None]; w = np.where(there, b.wire[np.where(there, b.starts[js, None]+grid, 0)], 0)
        blank = there & s['blank'][w]; kind = np.where(blank, b.types[w], -1) if self.kinds > 1 else np.where(blank, 0, -1); number = np.zeros(w.shape, np.int64)
        for c in np.unique(kind[blank]): m = kind == c; number[m] = (c*self.most+self.numbers(m))[m]
        return w, there, blank, np.where(blank, self.hole[number], np.where(there, s['value'][w], 0))
    def numbers(self, m):
        """Which hole each wire of a class is: the first, the second and so on. A number means nothing by itself, it only tells one wire from another; counted
        from 1 the great ones are hardly met and are learned by heart badly. With draw every message takes its numbers by lot among the first 256."""
        count = np.cumsum(m, 1)-1
        if self.draw is None: return count
        pool = min(self.most, max(256, m.shape[1])); lot = self.draw.random((len(m), pool)).argsort(1); return np.take_along_axis(lot, np.maximum(count, 0), 1)
    def pairs(self, b, w, there, code):
        """KEY*value of every $ in the messages: the cell it stands in, the key, the code of what it points at."""
        s = b.holes; row, col = np.nonzero(there); start = s['offset'][w[row, col]]; many = s['offset'][w[row, col]+1]-start; e = np.repeat(start-(np.cumsum(many)-many), many)+np.arange(many.sum()); row = np.repeat(row, many); to = s['to'][e]
        return row*w.shape[1]+np.repeat(col, many), s['key'][e], np.where(to < self.S, s['value'][np.minimum(to, self.S-1)+1], code[row, np.maximum(to-self.S, 0)])
    def numbered(self, b, js, whole):
        """The batch as the policy reads it, with the holes of each message in its wires."""
        (vectors, terms, sizes), inputs, types, a, y = whole; w, there, blank, code = self.places(b, js); cell, key, value = self.pairs(b, w, there, code); T = lambda x: torch.from_numpy(np.ascontiguousarray(x)).to(self.device)
        assert inputs[0].shape == w.shape; new = b.vectors[T(w.ravel())].float(); cell, key, value = T(cell), T(key), T(value)
        for m in range(0, len(cell), 65536): new.index_add_(0, cell[m:m+65536], (self.table[key[m:m+65536]]*self.table[value[m:m+65536]]).float())
        at = np.flatnonzero(blank.ravel()); new.index_add_(0, T(at), self.own*self.table[T(code.ravel()[at])].float()); self.now = T(code)
        consts = torch.arange(self.S+1, device=self.device); count = T(b.holes['size']).long(); enc = torch.cat((b.vectors[consts].float(), new)), torch.zeros(self.S+1+w.size, 1, dtype=torch.long, device=self.device), torch.cat((count[consts], count[T(w.ravel())]))
        self.known = T(b.holes['value'][1:self.S+1]); ids = (self.S+1+torch.arange(w.size, device=self.device)).view(w.shape); ids = torch.where(T(there), ids, 0)
        return enc, (ids, *inputs[1:]), types, a, y
    def unbound(self, enc, ids):
        """UNBIND: out of the vector of every wire of the messages, as it is read, its own value, not clean. VALUE holds a text, WIRE the hole of any other."""
        cells = torch.cat((torch.arange(1, self.S+1, device=ids.device).expand(len(ids), -1), ids), 1)
        return (nn.functional.normalize(enc[0].float(), dim=-1)*self.D**.5*(self.said+self.own))[cells]
    def values(self, a):
        """What every wire known to the message puts in a pair of the call."""
        return self.table[torch.cat((self.known.expand(len(self.now), -1), self.now), 1)][a].float()
