"""textvsa.py: the policy that reads the words of a message and writes the call as one VSA vector (owner, 27 December 2026, 12:29 and 13:07).

In.  Of a message the policy is not shown the syntax: the wires syntax.* and vm.evidence are taken out with their links. A wire that carries a text of
     the message, a word or a run of words that a call may name, holds
         TYPE*vm.value + TEXT*its text (P1 for a name) + POSITION*k for every place k where the message says it,   read by the matrix of all wires
         and beside it what the text means: the mean over its words of the vectors of their pieces in the table of DistilBERT, read by a matrix of its own.
     The table is frozen, each of its 768 numbers brought to mean 0 and spread 1; nothing of DistilBERT runs but the lookup. The page needs the product of the
     table and the matrix alone, 192 numbers for each of 30,522 pieces.
Out. One vector for the call, the vector of its own wire:
         @t2 tool.draw-set target=$obj3 property=$p.shape value=$literal.star      TYPE*tool.draw-set + TARGET*code of $obj3 + PROPERTY*code of $p.shape + VALUE*code of $literal.star
     cleaned by likeness: the tool among all tools, then each key of its schema among the wires that the schema allows. The codes of TYPE, of the tools and of the
     keys are fixed. The code of a wire is made by the policy from what it read there, since a random one, seen in one message only, cannot be predicted.
Small trials: tools/simulation/vsa-calls/README.md (81.3 of the unseen requests, wireVSS 74.4 on the same rows).
usage: textvsa.py PACK...      writes said.npz beside words.jsonl (vsa-calls/words.sh) in each pack"""
import json, os, sys
from pathlib import Path
import numpy as np
here = Path(__file__).resolve().parent; NAME = 'distilbert-base-uncased'; MOST = 2048
MENTION_TOKENS = json.loads((here.parents[2]/'models/common/assets/mention-tokens.json').read_text())

def seed32(text):
    """Exact 32-bit FNV-1a hash matching models/common/encoder.mjs seed() and algebra.seed_of()."""
    h = 2166136261
    for c in text.encode('utf-8'):
        h = (h ^ c) * 16777619 & 0xffffffff
    return h or 1

def spans(words, text):
    """Where a text stands among the words of the message, first and last place, every time it is said. The reader keeps some pairs as one word, `up to`,
    and a text may end inside it."""
    want = ''.join(text.split())
    if not want: return []
    out, parts = [], [(part, k) for k, w in enumerate(words) for part in w.split()]
    for i in range(len(parts)):
        got = ''
        for part, k in parts[i:]:
            got += part
            if not want.startswith(got): break
            if got == want: out.append((parts[i][1], k)); break
    return out

def prepare(pack):
    """said.npz of a pack: which cells of its rows are taken out, and for every cell with a text which text it is and where the message says it; for every text its pieces."""
    from transformers import AutoTokenizer
    pack = Path(pack); cut = AutoTokenizer.from_pretrained(NAME, local_files_only=True); vocab = cut.get_vocab()
    mention_pool = [t for t in MENTION_TOKENS if t in vocab]
    keep_grounded = os.environ.get('WEBMEET_GROUNDED') == '1' or os.environ.get('GROUNDED') == '1'
    ids = [json.loads(l)['id'] for l in (pack/'input4.jsonl').open()]; rows = {}
    for l in (pack/'words.jsonl').open(): r = json.loads(l); rows[r['id']] = r
    with np.load(pack/'input4.npz', allow_pickle=False) as z: lens = z['lens']
    assert len(ids) == len(lens); start = np.cumsum(lens)-lens; gone = np.zeros(int(lens.sum()), bool); texts, cell, text, many, place, lost, bad = {}, [], [], [], [], 0, []
    has_summary = False
    for j, i in enumerate(ids):
        r = rows.get(i)
        if r is None or 'error' in r or not r['words'] or r['cells'] > lens[j]: bad.append(i); continue
        words = [w[0] for w in r['words']]; pause = [w[2] for w in r['words']]+[1]
        quoted_cells = set(r.get('quotedCells') or ())
        row_grounded = keep_grounded or bool(r.get('inferredSummary'))
        for c, kind, said, _ in r['wires']:
            if kind == 'inferred.summary':
                if row_grounded:
                    gone[start[j]+c] = False; has_summary = True
                else:
                    gone[start[j]+c] = True
                continue
            if kind != 'vm.value': gone[start[j]+c] = True; continue
            found = spans(words, said)
            at = [k for p, q in found for k in (*(min(k, MOST-1) for k in range(p, q+1)), *[MOST]*pause[p], *[MOST+1]*pause[q+1])]
            lost += not at
            lookup = mention_pool[seed32(said.lower()) % len(mention_pool)] if (c in quoted_cells and mention_pool) else said
            cell.append(start[j]+c); text.append(texts.setdefault(lookup, len(texts))); many.append(len(at)); place += at
    # The meaning of a text is the mean over its words, and that of a word the mean over its pieces.
    known = list(texts); owns = [w for t in known for w in t.split()]; count = np.array([len(t.split()) for t in known], np.int64); assert (count > 0).all()
    pieces = cut(owns, add_special_tokens=False)['input_ids'] if owns else []; size = np.array([len(p) for p in pieces], np.int64); assert (size > 0).all(), 'a word without pieces'
    each = np.repeat(1/np.repeat(count, count)/size, size).astype(np.float32); per = np.add.reduceat(size, np.cumsum(count)-count) if len(count) else size
    order = np.argsort(cell, kind='stable'); assert (order == np.arange(len(order))).all()
    no_live = any(r.get('noLiveSource') for r in rows.values())
    np.savez(pack/'said.npz', gone=gone, cell=np.array(cell, np.int64), text=np.array(text, np.int32), many=np.array(many, np.int32), place=np.array(place, np.uint16), piece=np.array([p for x in pieces for p in x], np.int32), weight=each, pieces=per.astype(np.int32))
    meta_out = dict(rows=len(ids), withoutWords=bad, textsNotFound=lost, texts=len(known), quoteParity=1)
    if no_live: meta_out['noLiveSource'] = True
    if has_summary or keep_grounded: meta_out['inferredSummary'] = True
    (pack/'said.json').write_text(json.dumps(meta_out)+'\n'); return pack.name, len(ids), len(bad), lost

if __name__ == '__main__':
    for p in sys.argv[1:]: print(*prepare(p), flush=True)
    sys.exit()

import hashlib, os, zipfile, torch
from torch import nn
import algebra
INSIDE = ('meaning.', 'sure')   # weights that the page does not read: they stand in the table, or serve the fit alone
beside = lambda archive: Path(archive).with_suffix('.said.pt')
# The keys that take a name out of the message.
TAKES = {('tool.draw-node', 'name'), ('tool.draw-rename', 'name'), ('tool.draw-group', 'name'), ('tool.draw-bar', 'label'), ('tool.draw-find', 'query'), ('tool.knowledge-find', 'query')}

class Said:
    """What the wires of the messages say, for a fit."""
    def __init__(self, menu, device):
        self.S, self.D, self.device, self.sets = menu['constants'], menu['dim'], device, []; self.packs, self.holes, self.no_live_source, self.inferred_summary = [], False, None, None; self.swapped = 0.; self.shared = None; code = lambda names: torch.from_numpy(algebra.atoms_of([algebra.seed_of(n) for n in names], menu['dim'])).to(device).float()
        self.places = torch.cat((code(['rposition'])*code([f'vPLACE {k}' for k in range(MOST)]), code(['rpause'])*code(['vbefore', 'vafter']))); domain = menu['domain']
        self.never = next(c for c in range(len(domain[0][0])) if not any(row[c] for tool in domain for row in tool))   # a class of wire that no argument may name
    def add(self, b, pack):
        """The rows without their words are given back, to be left out."""
        with np.load(Path(pack)/'said.npz') as z: s = {k: z[k] for k in z.files}
        assert len(s['gone']) == int(b.lens.sum()); at = np.full(len(s['gone']), -1, np.int32); at[s['cell']] = np.arange(len(s['cell'])); first = lambda n: np.cumsum(n, dtype=np.int64)-n
        # SYNTAX=kept, a trial: the wires of the syntax stay beside the words with their meaning, with their links, as wireVSS reads them.
        if os.environ.get('SYNTAX') == 'kept': s['gone'][:] = False
        s.update(at=at, placed=first(s['many']), begun=first(s['pieces'])); b.said = s; self.sets.append(b); self.packs.append(pack)
        meta = json.loads((Path(pack)/'said.json').read_text()); no_live = bool(meta.get('noLiveSource')); inf_sum = bool(meta.get('inferredSummary'))
        if self.no_live_source is None: self.no_live_source = no_live
        else: assert self.no_live_source == no_live, f'Mixed noLiveSource across packs: {pack}'
        if self.inferred_summary is None: self.inferred_summary = inf_sum
        else: self.inferred_summary = self.inferred_summary or inf_sum
        return set(meta['withoutWords'])
    def nominals(self, ids):
        """Which wires with a text are words of one nominal group, for the trial of the holes (whole.py, NAMES=holes)."""
        for b, names, pack in zip(self.sets, ids, self.packs):
            s, row = b.said, {i: j for j, i in enumerate(names)}; s['nominal'] = np.zeros(len(s['cell']), bool)
            for l in (Path(pack)/'words.jsonl').open():
                r = json.loads(l); j = row.get(r['id'])
                if j is None or 'error' in r: continue
                groups = {c for c, kind, _, _ in r['wires'] if kind == 'syntax.nominal'}; at = s['at'][b.starts[j]:]
                for c, kind, _, refs in r['wires']:
                    if kind == 'vm.value' and len(refs) == 1 and refs[0] in groups and at[c] >= 0: s['nominal'][at[c]] = True
    def ready(self):
        """The table of DistilBERT, each number brought to mean 0 and spread 1 over the pieces as often as the messages say them."""
        if self.shared: return
        from transformers import AutoModel
        table = AutoModel.from_pretrained(NAME, local_files_only=True).get_input_embeddings().weight.detach().to(self.device).float(); often = np.zeros(len(table))
        for b in self.sets:
            s = b.said; times = np.bincount(s['text'], minlength=len(s['pieces'])); np.add.at(often, s['piece'], np.repeat(times, s['pieces'])*s['weight'])
        w = torch.from_numpy(often/often.sum()).to(self.device).float()[:, None]; mean = (table*w).sum(0); spread = ((table-mean)**2*w).sum(0).sqrt().clamp_min(1e-4); self.table = ((table-mean)/spread).clamp(-6, 6)
        self.raw, self.mean, self.spread = table, mean, spread
    def others(self, menu, rows, inside, words, seed, least=.4, holes=False):
        """The names of a message are anybody's, and a table that says what words mean lets a fit learn those of its rows by heart: on 27 December the same 265
        taught wordings were right in 80.8 of 100 with names of the rows and in 58.1 with others (wireVSS, to which a name is a place, 85.3 and 89.1). So in a
        share of the rows of a fit, `swapped`, every word that is a name means another word, drawn by lot, the same all through the message.
        A name may be a common noun, `Report`, so the calls of the row itself say which words are names in it; a word that is one in `least` of the rows that say it is one
        everywhere, also where no call takes it. Never a word of the books of the tools, `inside`, nor one that more than 1 row in 20 says, `the` or `of`. It becomes a
        word that is a name somewhere, or a word of the table that no list of ours has (`words`). `rows` are the taught ones, pairs of a pack and a row."""
        from transformers import AutoTokenizer
        vocab = AutoTokenizer.from_pretrained(NAME, local_files_only=True).get_vocab(); piece_of = sorted(vocab, key=vocab.get); inner = np.array([p.startswith('##') for p in piece_of]); taught = [np.zeros(len(b.lens), bool) for b in self.sets]
        takes = np.array([[k < len(ks) and (op, ks[k]) in TAKES for k in range(max(map(len, menu['slots'])))] for op, ks in zip(menu['ops'], menu['slots'])]); said, taken, spelt = {}, {}, {}
        for i, j in rows: taught[i][j] = True
        own = []
        for b, use in zip(self.sets, taught):
            s = b.said; piece = s['piece']; head = np.flatnonzero(~inner[piece]); size = np.diff(np.append(head, len(piece))); at = np.arange(len(piece))-np.repeat(head, size)
            with np.errstate(over='ignore'): word = np.add.reduceat((piece.astype(np.uint64)+1)*np.power(np.uint64(1000003), at.astype(np.uint64)), head)
            s['word'] = np.repeat(word, size); lo = np.searchsorted(head, s['begun']); many = np.searchsorted(head, s['begun']+s['pieces'])-lo; row = np.repeat(np.arange(len(b.lens)), b.lens)
            def count(cells, into):
                cells = cells[use[row[s['cell'][cells]]]]; t = s['text'][cells]; m = many[t]; e = np.repeat(lo[t]-(np.cumsum(m)-m), m)+np.arange(m.sum())
                pairs = np.unique(np.stack((np.repeat(row[s['cell'][cells]], m).astype(np.uint64), word[e])), axis=1); found, times = np.unique(pairs[1], return_counts=True)
                for w, n in zip(found.tolist(), times.tolist()): into[w] = into.get(w, 0)+n
                return pairs
            count(np.arange(len(s['cell'])), said); gold = b.gold; args = gold[:, 3:]; r, k = np.nonzero(takes[gold[:, 2]][:, :args.shape[1]] & (args >= self.S))
            cells = s['at'][b.starts[gold[r, 0]]+args[r, k]-self.S]; own.append(count(np.unique(cells[cells >= 0]), taken))
            first = np.unique(word, return_index=True); spelt.update({int(w): tuple(piece[head[n]:head[n]+size[n]].tolist()) for w, n in zip(*first)})
        plain = lambda w: ''.join(piece_of[p].removeprefix('##') for p in spelt[w]); many = len(rows)/20
        names = [w for w in sorted(taken) if said[w] <= many and plain(w).isalpha() and len(plain(w)) > 1 and plain(w) not in inside]; known = np.array(names, np.uint64); self.names = len(names)
        if holes:
            # Not every word that the books lack: they have no `how many` either. One that the calls take as a name in `least` of its rows, or that no list of ours has.
            strange = np.array(sorted(w for w in spelt if plain(w).isalpha() and plain(w) not in inside and (plain(w) not in words or taken.get(w, 0) >= least*said.get(w, np.inf))), np.uint64); self.holes = vocab['[UNK]']
            print(dict(strange=len(strange), some=[plain(int(w)) for w in strange[::max(1, len(strange)//40)]]), flush=True)
            for b in self.sets: s = b.said; s['strange'] = strange[np.searchsorted(strange, s['word']).clip(max=len(strange)-1)] == s['word']
        def index(word): n = np.searchsorted(known, word).clip(max=len(known)-1); return np.where(known[n] == word, n, -1)
        for b, pairs in zip(self.sets, own): n = index(pairs[1]); b.said['word'] = index(b.said['word']).astype(np.int32); b.said['own'] = np.unique((pairs[0].astype(np.int64)*self.names+n)[n >= 0])
        self.everywhere = np.array([taken[w] >= least*said[w] for w in names]); self.lot = np.random.default_rng(seed)
        self.pool = [spelt[w] for w in names]+[(n,) for n, p in enumerate(piece_of) if p.isascii() and p.isalpha() and len(p) > 2 and p not in words]
        here = [plain(w) for w, e in zip(names, self.everywhere) if not e]; return dict(names=len(names), everywhere=int(self.everywhere.sum()), others=len(self.pool), onlyWhereTaken=sorted(here, key=len)[::max(1, len(here)//14)])
    def use_shared(self, archive, model):
        """Share the frozen quantized word-meaning table (`said`) from an existing textVSA archive so it is not stored twice."""
        archive = Path(archive).resolve()
        with zipfile.ZipFile(archive) as z:
            info = json.loads(z.read('manifest.json'))['said']
            many, wide = info['pieces'], info['width']
            body = z.read('said')
        self.table = torch.from_numpy(np.frombuffer(body, '<f4', many)[:, None]*np.frombuffer(body, 'i1', offset=4*many).reshape(many, wide)).to(self.device)
        self.shared = {'pieces': many, 'width': wide, 'shared': True, 'from': archive.name, 'sha256': hashlib.sha256(body).hexdigest()}
        model.meaning = nn.Identity()
    def begun(self, archive, model):
        """The way in of an earlier fit: what stood beside its archive, to go on from it; or with SAID=archive the table that the archive holds, as the page reads it."""
        if self.shared:
            if beside(archive).exists():
                kept = torch.load(beside(archive))
                if 'sure' in kept: model.sure.data.fill_(float(kept['sure']))
            return
        if os.environ.get('SAID') == 'archive':
            with zipfile.ZipFile(archive) as z: s = json.loads(z.read('manifest.json'))['said']; many, wide = s['pieces'], s['width']; body = z.read('said')
            self.table = torch.from_numpy(np.frombuffer(body, '<f4', many)[:, None]*np.frombuffer(body, 'i1', offset=4*many).reshape(many, wide)).to(self.device); model.meaning = nn.Identity(); return
        kept = torch.load(beside(archive)); self.mean, self.spread = kept['mean'].to(self.device), kept['spread'].to(self.device)
        self.table = ((self.raw-self.mean)/self.spread).clamp(-6, 6); model.meaning.load_state_dict({'weight': kept['meaning']}); model.sure.data.fill_(float(kept['sure']))
    def write(self, archive, model):
        """Into the archive the table that the page reads, 192 numbers for each piece, eight bits each, and the pieces; beside it what a fit needs to go on."""
        if self.shared:
            torch.save(dict(sure=model.sure.item(), shared=self.shared), beside(archive))
            return
        from transformers import AutoTokenizer
        table = (self.table @ model.meaning.weight.detach().T).float().cpu().numpy(); scale = np.maximum(abs(table).max(1, keepdims=True), 1e-12)/127; names = AutoTokenizer.from_pretrained(NAME, local_files_only=True).get_vocab()
        with zipfile.ZipFile(archive, 'a') as z:
            for name, content in (('said', scale.astype('<f4').tobytes()+np.rint(table/scale).clip(-127, 127).astype('i1').tobytes()), ('vocab.json', json.dumps(sorted(names, key=names.get), ensure_ascii=False, separators=(',', ':')).encode())): z.writestr(zipfile.ZipInfo(name), content, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
        torch.save(dict(meaning=model.meaning.weight.detach().cpu(), mean=self.mean.cpu(), spread=self.spread.cpu(), sure=model.sure.item()), beside(archive))
    def manifest(self):
        extra = {}
        if self.no_live_source: extra['noLiveSource'] = True
        if self.inferred_summary: extra['inferredSummary'] = True
        return {'said': {**self.shared, **extra}} if self.shared else {'said': {'pieces': len(self.table), 'width': 192, 'quoteParity': 1, **extra}}
    def hidden(self, b, j): n = b.starts[j]; return b.said['gone'][n:n+b.lens[j]]
    def written(self, b, js, whole, a):
        """The batch with a vector of its own for every cell: POSITION goes into the wires with a text, their meaning into self.flat; what is taken out loses its links."""
        (vectors, terms, sizes), (ids, graph), types, at, y = whole; s, S, (n, L), device = b.said, self.S, ids.shape, self.device; T = lambda x: torch.from_numpy(np.ascontiguousarray(x)).to(device)
        there = np.arange(L) < b.lens[js][:, None]; where = np.where(there, b.starts[js, None]+np.arange(L), 0); new = torch.cat((vectors[:S+1], vectors[ids.ravel()])).float(); count = torch.cat((sizes[:S+1], sizes[ids.ravel()])).clone()
        k = np.where(there, s['at'][where], -1).ravel(); cells = np.flatnonzero(k >= 0); k = k[cells]
        def spread(begin, many): e = np.repeat(begin-(np.cumsum(many)-many), many)+np.arange(many.sum()); return np.repeat(cells, many), e
        to, e = spread(s['placed'][k], s['many'][k]); new.index_add_(0, T(to)+S+1, self.places[T(s['place'][e].astype(np.int64))]); count.index_add_(0, T(cells)+S+1, T(s['many'][k]).to(count.dtype))
        text = s['text'][k]; to, e = spread(s['begun'][text], s['pieces'][text]); which, table = s['piece'][e].astype(np.int64), self.table
        if self.holes: which[np.repeat(s['nominal'][k], s['pieces'][text]) & s['strange'][e]] = self.holes
        if self.swapped:
            # One lot for the row, whether its names change, and one for each of its names.
            word, row = s['word'][e], to//L; own = np.append(s['own'], -1); mine = js[row].astype(np.int64)*self.names+word; taken = own[np.searchsorted(s['own'], mine)] == mine
            turn = (word >= 0) & (self.everywhere[word] | taken) & (self.lot.random(n) < self.swapped)[row]; own, back = np.unique(row[turn]*self.names+word[turn], return_inverse=True); given = self.lot.integers(len(self.pool), size=len(own))
            mine = [self.pool[g] for g in given]; size = np.array([len(p) for p in mine], np.int64); flat = T(np.array([p for x in mine for p in x], np.int64))
            table = torch.cat((table, table.new_zeros(len(own), table.shape[1]).index_add_(0, T(np.repeat(np.arange(len(own)), size)), table[flat]*T(np.repeat(1/np.maximum(size, 1), size).astype(np.float32))[:, None]))); which[turn] = len(self.table)+back.ravel()
        self.flat = torch.zeros(len(new), table.shape[1], device=device).index_add_(0, T(to)+S+1, table[T(which)]*T(s['weight'][e])[:, None])
        gone = T(there & s['gone'][where]); self.gone = gone[T(a)]; seen = torch.cat((torch.zeros(n, S, dtype=torch.bool, device=device), gone), 1); types = torch.where(seen, torch.full_like(types, self.never), types); seen = seen[T(a)]; width = S+L
        off = seen[graph[0]//width, graph[0] % width] | seen[graph[1]//width, graph[1] % width]; ids = torch.where(T(there), S+1+torch.arange(n*L, device=device).view(n, L), 0)
        return (new, torch.zeros(len(new), 0, dtype=torch.long, device=device), count), (ids, graph[:, ~off]), types, at, y

def written(base):
    """The policy `base`, whose layers read the wires, with the words in and this way out."""
    class TextVSA(base):
        mode = 'textVSA'
        def __init__(self, menu, roles):
            super().__init__(menu, roles); W, self.D = self.op.in_features, menu['dim']; del self.op, self.role, self.query
            self.meaning = nn.Linear(768, W, bias=False); self.write = nn.Sequential(nn.Linear(W, 768), nn.GELU(), nn.Linear(768, self.D)); self.point = nn.Linear(W, self.D); self.sure = nn.Parameter(torch.tensor(3.))
            code = lambda texts: torch.from_numpy(algebra.atoms_of([algebra.seed_of(t) if t else 0 for t in texts], self.D)).float()
            kind = code(['rtype'])[0]; self.register_buffer('tools', kind*code(['v'+(o or 'STOP') for o in menu['ops']]), persistent=False)   # TYPE*tool
            self.register_buffer('slots', torch.stack([code([f'r{json.dumps([o, k, "ref", 0], separators=(",", ":"))}' for k in ks]+['']*(self.arity-len(ks))) for o, ks in zip(menu['ops'], menu['slots'])]), persistent=False)
        def embed(self, vectors, terms, count):
            assert len(vectors) == len(self.said.flat); return self.start(self.bundle(vectors.float()*count.float().rsqrt().unsqueeze(-1))+self.meaning(self.said.flat))
        def forward(self, table, inputs, types, batch, steps, actions=None, previous=None):
            """The likeness of the predicted vector to every tool, and for each key of the chosen tool to every wire that it may name."""
            from common.training.policy import propagate
            ids, graph = inputs; S = self.constants; assert not getattr(self, 'marks', False)
            x = propagate(torch.cat((table[1:S+1].expand(len(batch), -1, -1), table[ids[batch]]), 1), graph, self.messages, self.passes, None)
            features, wires = self.represent(x[:, S:]); state = features[torch.arange(len(steps), device=x.device), steps]; keys = self.keys(torch.cat((x[:, :S], wires), 1))
            with torch.autocast(x.device.type, enabled=False):
                self.call = nn.functional.normalize(self.write(state.float()), dim=-1); self.codes = nn.functional.normalize(self.point(keys.float()), dim=-1)*self.D**.5
                tools = self.call @ self.tools.T*self.D**-.5; chosen = tools.argmax(-1) if actions is None else actions
                allowed = self.domain[chosen].gather(2, types[batch, None, :].expand(-1, self.arity, -1).long())
                if self.current_slots is not None: allowed[:, :, :S] &= ~self.current_slots[chosen, :, None]
                allowed &= torch.arange(keys.shape[1], device=x.device)[None, None] < (S+steps[:, None, None])
                return tools, (torch.bmm(self.call[:, None]*self.slots[chosen], self.codes.transpose(1, 2))*self.D**-.5).masked_fill(~allowed, -1e4)
        def taught(self, enc, inputs, types, batch, y):
            """The loss: the vector is drawn to that of the call's own wire, and the right tool and the right wires must be the likest."""
            tools, scores = self(self.embed(*enc), inputs, types, batch, y[:, 1], y[:, 2]); given = y[:, 3:] >= 0; gold = y[:, 3:]
            with torch.autocast(tools.device.type, enabled=False):
                values = self.codes.detach()[torch.arange(len(y), device=y.device)[:, None], gold.clamp_min(0)]; wire = self.tools[y[:, 2]]+(self.slots[y[:, 2]]*values*given.unsqueeze(-1)).sum(1); times = self.sure.exp()
                chosen = scores[given]; chosen = torch.where(chosen > -9e3, chosen*times, chosen)
                return (1-nn.functional.cosine_similarity(self.call, wire, dim=-1)).mean()+nn.functional.cross_entropy(tools*times, y[:, 2])+nn.functional.cross_entropy(chosen, gold[given], reduction='sum')/len(y)
    return TextVSA
