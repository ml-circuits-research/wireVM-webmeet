"""textVSA (owner, 27 December 2026, 12:29): the policy reads the words of the message as VSA points and not its syntax; all else is wireVSS.

    Recolour the third violet          the words of one part of a message
        $literal.violet    what the wire had: TYPE*vm.value + TEXT*its text (P1 for a name)      + WORD*what the word means + POSITION*4
        $literal.the_20third                                                                    + WORD*the mean of the two + POSITION*2 + POSITION*3

Every word of a message, and every run of words that a call may name, has a wire of its own already, vm.value; words.mjs writes which. Those wires get the two new keys.
The wires syntax.* and vm.evidence are taken out: the policy does not see them, nor any link to or from them. The calls point at the same wires as before, so tools and
labels are the same. Position is a fixed random code for each number. The meaning is a vector of DistilBERT, frozen: each of its 768 numbers brought to mean 0 and
spread 1 over the trained words, and carried to 1,024 by a fixed random matrix, so that it weighs as much in the sum as any other code.
    _words          what DistilBERT gives for the word after it read the whole part
    _words_table    only its table of words: the same vector for a word in every sentence, nothing to run but a lookup
    _modern         with either of them: ModernBERT-base (150 million numbers) in place of DistilBERT (66 million)
    _words_bare     position alone, no meaning
    _direct         with a meaning: it does not go into the sum of the wire; the policy reads its 768 numbers by a matrix of its own (owner, 13:01)
    _role           also ROLE*verb, head, dependent, modifier or marker, what the reading of soplang-nlu makes of the word (owner, 13:01)
    _words_beside   the meanings and the positions, and the syntax stays"""
import json
from pathlib import Path
import numpy as np, torch

def spans(words, text):
    """Where a text stands among the words, first and last place, every time it is said. The reader keeps some pairs as one word, `up to`, and a text may end inside it."""
    want, out, parts = ''.join(text.split()), [], [(part, k) for k, w in enumerate(words) for part in w.split()]
    for i in range(len(parts)):
        got = ''
        for part, k in parts[i:]:
            got += part
            if not want.startswith(got): break
            if got == want: out.append((parts[i][1], k)); break
    return out

def meanings(texts, table, modern=False, device='cuda'):
    """One vector for each word of each list of words: the mean over its pieces."""
    from transformers import AutoModel, AutoTokenizer
    name = 'answerdotai/ModernBERT-base' if modern else 'distilbert-base-uncased'; read = AutoTokenizer.from_pretrained(name, local_files_only=True); model = AutoModel.from_pretrained(name, local_files_only=True).to(device).eval()
    count = np.array([len(t) for t in texts]); first = np.cumsum(count)-count; out = torch.zeros(int(count.sum()), 768, dtype=torch.half, device=device); order = np.argsort(count, kind='stable')
    for n in range(0, len(order), 256):
        some = [int(k) for k in order[n:n+256] if count[k]]
        if not some: continue
        enc = read([[' '+w if modern else w for w in texts[k]] for k in some], is_split_into_words=True, padding=True, truncation=True, max_length=512, return_tensors='pt')
        with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16): h = (model.get_input_embeddings()(enc['input_ids'].to(device)) if table else model(input_ids=enc['input_ids'].to(device), attention_mask=enc['attention_mask'].to(device)).last_hidden_state).float()
        at = np.array([[-1 if w is None else first[k]+w for w in enc.word_ids(r)] for r, k in enumerate(some)]); there = torch.from_numpy(at >= 0).to(device); to = torch.from_numpy(at).to(device)[there]
        whole, one = torch.unique(to, return_inverse=True); total = torch.zeros(len(whole), 768, device=device).index_add_(0, one, h[there]); out[whole] = (total/torch.bincount(one, minlength=len(whole))[:, None]).half()
    return out, first

class Words:
    def __init__(self, S, D, atoms_of, seed_of, kind, modern=False, never=None, direct=False, roles=False, device='cuda'):
        self.direct, self.roles, self.names, self.said = direct, roles, ['']+['verb', 'head', 'dependent', 'modifier', 'marker', 'auxiliary', 'negation', 'conjunction', 'discourse', 'complement', 'other'], 0
        self.never = never   # a class of wire that no argument may name: what a wire taken out is said to be
        assert kind in ('whole', 'table', 'bare'); self.modern = modern; self.S, self.D, self.kind, self.device, self.sets = S, D, kind, device, []; T = lambda x: torch.from_numpy(atoms_of(np.array(x, np.int64))).to(device).float()
        self.word = T([seed_of('rword')])[0]; self.places = T([seed_of('rposition')])[0]*T([seed_of(f'vPLACE {k}') for k in range(2048)])
        self.role = T([seed_of('rrole')])[0]*T([seed_of('vROLE '+k) for k in self.names]); self.role[0] = 0
        g = torch.Generator().manual_seed(162); self.carry = (torch.randn(768, D, generator=g)/768**.5).to(device)
    def add(self, b, folder, ids, keep_syntax):
        """What stands in each cell of each row of a pack: the places of its words, and whether the policy sees it at all."""
        rows = {}
        for l in open(Path(folder)/'words.jsonl'): r = json.loads(l); rows[r['id']] = r
        assert not [i for i in ids if i not in rows or 'error' in rows[i]], 'a row without its words'
        start = np.cumsum(b.lens)-b.lens; gone = np.zeros(int(b.lens.sum()), bool); cell, place, share, texts, lost, base, roles = [], [], [], [], 0, [], []
        for j, i in enumerate(ids):
            r = rows[i]; words = [w[0] for w in r['words']]; texts.append(words); base.append(self.said); self.said += len(words)
            if self.roles: roles += [self.names.index(w[2]) if w[2] in self.names else len(self.names)-1 for w in r['words']]
            assert r['cells'] <= b.lens[j]
            for c, kind, text, _ in r['wires']:
                if kind != 'vm.value': gone[start[j]+c] = not keep_syntax; continue
                found = [k for p, q in spans(words, text) for k in range(p, q+1)]; lost += not found
                cell += [start[j]+c]*len(found); place += found; share += [1/max(1, len(found))]*len(found)
        b.said = dict(gone=gone, cell=np.array(cell, np.int64), place=np.array(place, np.int64), share=np.array(share, np.float32), many=np.bincount(cell, minlength=len(gone)), texts=texts, base=np.array(base), role=np.array(roles, np.int64)); b.said['first'] = np.cumsum(b.said['many'])-b.said['many']; self.sets.append(b)
        order = np.argsort(b.said['cell'], kind='stable'); assert (order == np.arange(len(order))).all(), 'cells out of order'; return lost
    def ready(self, trained):
        """The meanings of all the words, brought to the same scale with what the trained rows say. trained: for each pack, which rows."""
        if self.kind == 'bare': return
        whole, held = meanings([t for b in self.sets for t in b.said['texts']], self.kind == 'table', self.modern); row = 0; mine = np.zeros(len(whole), bool)
        for b, js in zip(self.sets, trained):
            for j, t in enumerate(b.said.pop('texts')):
                assert held[row] == b.said['base'][j]; mine[held[row]:held[row]+len(t)] = j in js; row += 1
        some = whole[torch.from_numpy(np.flatnonzero(mine)[::max(1, int(mine.sum()//200000))]).to(self.device)].float(); mean, spread = some.mean(0), some.std(0).clamp_min(1e-4)
        self.means = torch.cat([((whole[n:n+65536].float()-mean)/spread).clamp(-6, 6).half() for n in range(0, len(whole), 65536)])
    def hidden(self, b, js, L):
        n = b.lens[js]; there = np.arange(L) < n[:, None]; return there & b.said['gone'][np.where(there, b.starts[js, None]+np.arange(L), 0)]
    def written(self, b, js, whole):
        """The batch with a vector for every cell: the wires of words get WORD and POSITION; links that touch a wire taken out are taken out."""
        (vectors, terms, sizes), (ids, graph), types, a, y = whole; s, S, (n, L) = b.said, self.S, ids.shape; device = self.device
        new = torch.cat((vectors[:S+1], vectors[ids.ravel()])).float(); count = torch.cat((sizes[:S+1], sizes[ids.ravel()])).clone(); there = np.arange(L) < b.lens[js][:, None]; at = np.where(there, b.starts[js, None]+np.arange(L), 0)
        many = np.where(there, s['many'][at], 0).ravel(); cell = np.repeat(np.arange(n*L), many); e = np.repeat(s['first'][at].ravel()-(np.cumsum(many)-many), many)+np.arange(many.sum()); T = lambda x: torch.from_numpy(np.ascontiguousarray(x)).to(device); to, place = T(cell)+S+1, s['place'][e]
        new.index_add_(0, to, self.places[T(np.minimum(place, 2047))]); count = count+torch.cat((count.new_zeros(S+1), T(many*(1+self.roles)+(many > 0)*(self.kind != 'bare' and not self.direct))))
        if self.roles: new.index_add_(0, to, self.role[T(s['role'][s['base'][js][cell//L]-s['base'][0]+place])])
        if self.direct: self.flat = torch.zeros(len(new), 768, device=device).index_add_(0, to, self.means[T(s['base'][js][cell//L]+place)].float()*T(s['share'][e])[:, None])
        elif self.kind != 'bare': new.index_add_(0, to, (self.means[T(s['base'][js][cell//L]+place)].float() @ self.carry)*self.word*T(s['share'][e])[:, None])
        ids = torch.where(T(there), S+1+torch.arange(n*L, device=device).view(n, L), 0); self.gone = T(self.hidden(b, js, L)); width = S+L; seen = torch.cat((torch.zeros(n, S, dtype=torch.bool, device=device), self.gone), 1)[a]
        types = torch.where(torch.cat((torch.zeros(n, S, dtype=torch.bool, device=device), self.gone), 1), torch.full_like(types, self.never), types)
        off = seen[graph[0]//width, graph[0] % width] | seen[graph[1]//width, graph[1] % width]
        return (new, torch.zeros(len(new), 1, dtype=torch.long, device=device), count), (ids, graph[:, ~off]), types, a, y
