"""Fit one policy on every drawing row packed for one version of execution: the earlier rows and the new ones.
usage: whole.py OUT_PREFIX PASSES FOLDER...          through pworker, one job at a time

Each FOLDER holds pack-*. The fit continues START. Of the rows of starts162, one written request in
twelve is never trained on, and the last two name versions of every other request are kept as the test with other
names. After each pass the weights are written to OUT_PREFIX-passN.zip, trial weights that stay in runs/, and three
counts are printed: rows right among trained ones, with other names, and with wordings never trained. A row is right
when every step is right given the correct steps before it. At the end, OUT_PREFIX-wrong.json lists the rows of a
sample of 20,000 trained ones that are still wrong, to be read: the policy fails, or the taught steps are wrong."""
from collections import defaultdict
from pathlib import Path
import contextlib, hashlib, importlib.util, json, os, subprocess, sys, time
import numpy as np, torch
here = Path(__file__).resolve().parent
# MODEL=toolVSS fits the other policy of this menu on the same rows, in the same order and the same steps (compare3).
for name in ('FORM', 'MARKS', 'WIRES', 'LINKS', 'ORDER', 'START', 'NAMES', 'LAYERS', 'SYNTAX', 'SAID_FROM', 'DEVICE', 'STEPS', 'BATCH', 'COURTESY', 'CHUNKER', 'HELD'):
    if os.environ.get(name) == 'none': del os.environ[name]   # a job says none where there is nothing to say
# START=new: from first numbers by lot, as textVSA begins, and not from the starting model or an earlier fit.
fresh = os.environ.get('START') == 'new'
if fresh: del os.environ['START']
mode = os.environ.get('MODEL', 'wireVSS')
sys.path.insert(0, str(here.parent))
def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
algebra = module('algebra', here/'algebra.py'); sys.modules['algebra'] = algebra; calls = module('calls', here/'calls.py'); textvsa = module('textvsa', here/'textvsa.py'); base = module('starts', here/'fit.py'); f = module('mass', here.parent/'mass38/train.py').f
runs = base.runs
out, passes = Path(sys.argv[1]), int(sys.argv[2]); folders = [Path(p).resolve() for p in sys.argv[3:]]
# PASSES 0 is a trial: thirty steps, the three counts, nothing written.
# SEED=n gives another order of the rows and another dropout mask, to measure the spread between two fits of the same data.
rate, seed, smoke = float(os.environ.get('RATE', .00015)), int(os.environ.get('SEED', 731)), passes == 0
# SECONDS_ONLY=n with PASSES 0 takes the ordinary steps for n seconds and says what a whole pass would take.
seconds = float(os.environ.get('SECONDS_ONLY', 0))
passes = max(passes, 1)
# NAMES=.5, for textVSA: in half of the rows of a step the names of the message mean other words, drawn by lot (textvsa.py, others).
# NAMES=holes, a trial: in a nominal group a word that is only ever a name, or was never seen, is one and the same unknown word (textvsa.py, others).
holes = os.environ.get('NAMES') == 'holes'; swap = 0. if holes else float(os.environ.get('NAMES') or 0)
device = os.environ.get('DEVICE') or ('cuda' if torch.cuda.is_available() else 'cpu')
use_cuda = device == 'cuda'
autocast = lambda: torch.autocast('cuda', dtype=torch.bfloat16) if use_cuda else contextlib.nullcontext()
max_steps = int(os.environ['STEPS']) if os.environ.get('STEPS') else 0
pack_dirs = sorted(p for folder in folders for p in folder.glob('pack-*') if p.is_dir())
packs = [str(p.relative_to(runs)) if p.is_relative_to(runs) else str(p) for p in pack_dirs]
pack_path = {name: p for name, p in zip(packs, pack_dirs)}
talk = all(json.loads((pack_path[name]/'input4.json').read_bytes()).get('talk') for name in packs) if packs else False
if talk:
    assert packs and not list(out.parent.glob(out.name+'-pass*'))
    execution, shown = 0, None
else:
    versions = {int((folder/'execution.txt').read_text()) for folder in folders}
    # One version of execution, or 7 beside the later ones: version 8 is version 7 with tools appended to the menu, so
    # rows packed for 7 mean the same under 8; version 9 is version 8 with another order of the nodes in a layout, which
    # the policy is not shown; version 10 is version 9 with other words in an acknowledgement, after which the policy
    # stops as before. The check below holds them to that. Version 17 shows the policy more words: folders are packed
    # again for it (repack.sh), and the oldest rows, packed for 7, still show one code for such a word.
    assert packs and (len(versions) == 1 or versions <= {7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20}) and not list(out.parent.glob(out.name+'-pass*'))
    execution = max(versions)
    # From version 18 the words the policy is shown are made with the rows (shown-words.mjs): one list for every folder of
    # that version, the one that the data and the books of the tools give today, and it goes into the archive. SHOWN=kept fits
    # on the list of the folders whatever the day, to repeat an earlier fit.
    shown = None
    if execution >= 18:
        lists = {(folder/'shown-words.json').read_bytes() for folder in folders if int((folder/'execution.txt').read_text()) == execution}
        assert len(lists) == 1, 'The folders were packed with different lists of words'
        shown = json.loads(next(iter(lists)))
        if os.environ.get('SHOWN') != 'kept' and not smoke:   # a trial of thirty steps writes nothing
            own = next(folder for folder in folders if int((folder/'execution.txt').read_text()) == execution)/'shown-words.json'
            subprocess.run(['node', str(Path(__file__).with_name('shown-words.mjs')), '--check', str(own)], check=True)
torch.set_num_threads(2)
parent = here.parents[2]/'models/wireVSS/weights/starting/wireVSS-mass38-repair112-731-joint.zip'
# The form of the policy is that of the archive the fit continues, START; the starting model gives it only to a fit from the
# beginning and to the sizes tried with FORM. The kinds of links with a code from 2**32 on are those of the packs, added below.
if os.environ.get('START') and not os.environ.get('FORM'): parent = Path(os.environ['START']).resolve()
if talk:
    talk_roles = set()
    for name in packs:
        with np.load(pack_path[name]/'input4.npz', allow_pickle=False) as z:
            if len(z['edges']): talk_roles.update(np.unique(z['edges'][:, 1]).tolist())
    info = {'roles': sorted(int(r) for r in talk_roles), 'context': 'copied', 'simulation': {}}
    state, relation, agreement = {}, None, None
else:
    info, state = f.unpack(parent)
    own = [r for r in info['roles'] if r < 2**32]; assert info['roles'][:len(own)] == own
    info, state = {**info, 'roles': own}, {**state, 'messages.weight': state['messages.weight'][:2*(len(own)+1)]}
    relation, agreement = base.relations(info, state, packs, packs)
    info, state = relation.info, relation.state

part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
# WORDINGS=f fits on a share f of the written requests of starts162, a smaller share being a part of a larger
# one, to see whether the count of wordings matters: the tests with other names and with unseen wordings stay the same.
share = float(os.environ.get('WORDINGS', 1))
kept = lambda p: int(hashlib.sha256(('wordings ' + p).encode()).hexdigest()[:8], 16) / 2**32 < share
# WITHOUT=n,x leaves out the written requests of starts162 whose id starts with one of the letters, in training and
# in the checks alike. For a file that proved to teach harm: conv-n (ids n...), sending a node away without a verb
# of removal, raised the cases with a node deleted unasked from 11 to 18 and 21 of 1,049 in two fits of 24 December.
# conv-9c (ids 9c...), written on 25 December for the same kind of request, deleted a node of a replay story at a
# told sentence in both passes measured. A job gives several, joined by a colon: n:9c.
without = [x for x in os.environ.get('WITHOUT', '').replace(':', ',').split(',') if x]
# Rows of earlier batches that contradict the rest and are left out of every fit from 25 December on, by their id:
# left-out.jsonl of the batch, each with its reason. The first: an arrow sign between two names taught as a rename
# ("MEN5689 → FOR6109"), while every other row draws an arrow for it (owner, 25 December: resolve contradictions
# by logic).
left_file = here.parents[3]/'sop-llm-dataset/datasets/common/simulation/batches/starts162/left-out.jsonl'
left = {json.loads(l)['id'] for l in left_file.open()} if left_file.exists() else set()
left_seen = 0
# REPLACED=ids.txt: conversations built again (unnamed.py), or of an old set and left out of this fit. Their rows are taken only from the folders packed for
# the latest version of execution among those given; the earlier rows of the same conversations are left out.
replaced = set(Path(os.environ['REPLACED']).read_text().split()) if os.environ.get('REPLACED') else set()
latest = {folder for folder in folders if not talk and int((folder/'execution.txt').read_text()) == execution}
replaced_seen = 0
# The menu of the fit is the widest one among the packs. A pack of a narrower menu is kept as it is when its
# operations, slots and pointer domains are the beginning of the widest and its constants are the same: an index then names
# the same operation and a pointer the same place.
menus = {name: json.loads((pack_path[name]/'input4.json').read_bytes())['menu'] for name in packs}
menu = max(menus.values(), key=lambda m: len(m['ops']))
# From version 13 a slot may allow one class more in the widest menu (a row of nodes as the target of an edit): a
# pack of a menu that allows less is kept, since every pointer it holds is still allowed.
within = lambda narrow, wide: all(len(a) == len(b) and all(len(x) == len(y) and all(q or not p for p, q in zip(x, y)) for x, y in zip(a, b)) for a, b in zip(narrow, wide))
for m in menus.values():
    k = len(m['ops'])
    assert all(m[key] == menu[key][:k] for key in ('ops', 'slots')) and within(m['domain'], menu['domain'][:k]) and all(m[key] == menu[key] for key in ('bins', 'constants', 'dim', 'positions'))

# A wire is its VSA vector alone (owner, 26 December, 20:41 and 20:50: is that table needed, is it proven?). The table of hashed
# words that stood beside it held the numbers of 21 December, near to chance, 63 things on a row, and every fit kept them fixed.
menu = {**menu, 'table': False}
def bare(weights): return {k: v for k, v in weights.items() if k not in ('words.weight', 'lexical.weight', 'lexical.bias')}

def widen(weights):
    # An archive with fewer operations than the menu: rows of zeros for the appended ones and a bias below every
    # bias it has, as widen.py writes them. Every row it has stays as it is.
    old, new = len(weights['op.bias']), len(menu['ops'])
    if new == old: return weights
    stride = len(weights['role.weight'])//old
    assert new > old and max(map(len, menu['slots'])) <= stride
    grow = lambda t, rows, value=0.: torch.cat([t, t.new_full((rows, *t.shape[1:]), value)])
    return {**weights, 'op.weight': grow(weights['op.weight'], new-old), 'role.weight': grow(weights['role.weight'], (new-old)*stride),
            'op.bias': grow(weights['op.bias'], new-old, float(weights['op.bias'].min())-4)}

class NoTerms:
    """The rows of the table of hashed words, which no policy reads any more."""
    def __getitem__(self, where): return where[:, None][:, :0]

class Kept:
    """The vectors of the wires of a pack, in the memory of the machine; a batch brings the rows it asks for to the
    card. On the card they grew with the data: the 747,000 rows of 26 December no longer fitted in its share."""
    def __init__(self, vectors): self.rows = vectors.cpu()
    def __getitem__(self, where): return self.rows[where.cpu()].to(where.device)

# WIRES=keys: a wire as algebra.py writes it, without the pair that said nothing and with one code for a key that the wire repeats.
# WIRES=holes, for wireVSA: a link as KEY*what it points at, and every wire says its own (calls.py).
wires = os.environ.get('WIRES'); assert wires in (None, 'keys', 'holes')
# LINKS=apart adds the wires one, two and three links away each with its own weights; ORDER=links reads a wire after every wire it names.
reach, order = os.environ.get('LINKS'), os.environ.get('ORDER'); assert reach in (None, 'apart') and order in (None, 'links')
sets, ids, train, renamed, unseen = [], [], [], [], []
# wireVSA writes the call as a vector (calls.py): `values` holds what each wire puts in a pair of it.
values = calls.Values(menu, menu['positions'], wires == 'holes') if mode == 'wireVSA' else None; assert not values or wires and order; assert values or wires != 'holes'
# textVSA reads the words of the message in place of its syntax, and writes the call as one vector (textvsa.py).
said = textvsa.Said(menu, device) if mode == 'textVSA' else None; assert not said or wires == 'keys' and order and not reach; wordless = 0
for i, name in enumerate(packs):
    pdir = pack_path[name]
    b, meta, _ = f.data(pdir/'input4', {**info, 'dataset': menus[name]['dataset']}, device=device)
    b.terms = NoTerms()
    if wires:
        with np.load(pdir/'input4.npz', allow_pickle=False) as z:
            if values: values.add(b, z['atoms'], b.sizes)
            b.vectors, b.sizes = algebra.bundle(z['atoms'], b.sizes, menu['dim'], device=device, references=wires != 'holes')
    b.vectors = Kept(b.vectors)
    if use_cuda: torch.cuda.empty_cache()
    without_words = said.add(b, pdir) if said else ()
    rows = [json.loads(l) for l in (pdir/'input4.jsonl').open()]
    assert len(rows) == len(b.actions)
    sets.append(b); ids.append([r['id'] for r in rows])
    for j, r in enumerate(rows):
        p = r['parent'] or r['id']
        if r['id'] in without_words: wordless += 1; continue
        if r['id'] in left or p in left: left_seen += 1; continue
        # Before anything else: until 26 December only conversations of starts162 were looked up in the list.
        if p in replaced and pdir.parent not in latest: replaced_seen += 1; continue
        if talk:
            if os.environ.get('HELD', '1') != '0' and part(p) % 12 == 0: unseen.append((i, j))
            elif kept(p): train.append((i, j))
            continue
        if not p.startswith('starts162-'): train.append((i, j)); continue
        if any(p.startswith('starts162-'+x) for x in without): continue
        names = int(r['id'][len(p)+1:].split('-')[0])        # which name version of its written request
        if part(p) % 12 == 0: unseen.append((i, j))
        elif names >= 10: renamed.append((i, j))
        elif kept(p): train.append((i, j))
if values: values.ready(sets, device)
if said and holes: said.nominals(ids)
if said and not os.environ.get('SAID_FROM'): said.ready()
if said: print(dict(rowsWithoutWords=wordless, wiresTakenOut=sum(int(b.said['gone'].sum()) for b in sets), of=sum(int(b.lens.sum()) for b in sets)), flush=True)
others = 0.   # the share of the rows that get other names while the policy is counted, not taught
if said and shown and (swap or holes or not talk): print(said.others(menu, train, {w.lower() for w in shown['inside']}, {w.lower() for w in shown['words']}, seed, holes=holes), flush=True)
pick = lambda p, n, s: [p[k] for k in np.random.default_rng(s).permutation(len(p))[:n]]
check, renamed, unseen = pick(train, 1500, 162), pick(renamed, 3000, 163), pick(unseen, 3000, 164)

def batch(i, js):
    b = sets[i]; a, _ = np.where(np.arange(max(b.actions[js])) < b.actions[js, None])
    whole = relation.attach(packs[i], js, a, b.batch(js)) if relation else b.batch(js)
    if order:
        L = whole[2].shape[1]-menu['constants']; places = np.tile(np.arange(L), (len(js), 1))
        for m, j in enumerate(js): o = algebra.by_dependency(b, j, menu['constants'], said and said.hidden(b, j)); places[m, :len(o)] = o
        model.order, model.now = torch.as_tensor(places[a], device=device), whole[4][:, 1]
    if said: said.swapped = swap if model.training else others; whole = said.written(b, js, whole, a); model.gone = said.gone
    if values:
        model.values = values.of(b, js)
        if wires == 'holes': whole = values.numbered(b, whole)
    return a, whole

def right(model, chosen, wrong_rows=None):
    if not chosen: return [0, 0]
    model.eval(); good = 0; by = defaultdict(list)
    for i, j in chosen: by[i].append(j)
    for i, js in sorted(by.items()):
        js = np.sort(np.array(js))
        for n in range(0, len(js), 24):
            some = js[n:n+24]; a, (enc, inp, types, pos, y) = batch(i, some)
            with torch.no_grad(), autocast():
                o, v = model(model.embed(*enc), inp, types, pos, y[:, 1], y[:, 2], previous=y[:, 3:-1])
            if values: v = model.cleaned()[0]
            bad = (o.argmax(-1) != y[:, 2]) | ((y[:, 3:] >= 0) & (v.argmax(-1) != y[:, 3:])).any(1)
            wrong = np.zeros(len(some), bool); np.logical_or.at(wrong, a, bad.cpu().numpy()); good += int((~wrong).sum())
            if wrong_rows is not None:
                # The first step that differs from the taught one: which step, the taught tool and the chosen one.
                bad, tool, taught = bad.cpu().numpy(), o.argmax(-1).cpu().numpy(), y[:, 2].cpu().numpy()
                for r in np.flatnonzero(wrong):
                    steps = np.flatnonzero(a == r); m = steps[bad[steps]][0]
                    wrong_rows.append(dict(id=ids[i][some[r]], pack=packs[i], step=int(np.searchsorted(steps, m)), of=len(steps),
                                           taught=menu['ops'][taught[m]] or 'STOP', chosen=menu['ops'][tool[m]] or 'STOP'))
    model.train()
    return [good, len(chosen)]

torch.manual_seed(seed); rng = np.random.default_rng(seed)
form = os.environ.get('FORM', '').split(':') if os.environ.get('FORM') else None
# toolVSS is the name of the small fast policy, whatever its reading (owner, 26 December, 22:55): the sum, or a transformer of
# few layers, which MODEL=toolVSS FORM=blocks:N:P makes and START continues.
start_state = f.unpack(Path(os.environ['START']).resolve())[1] if os.environ.get('START') else {}
layers = len([k for k in start_state if k.endswith('.attn.weight')]) if not form else int(form[1]) if form[0] == 'blocks' else 0
reading = 'wireVSS' if layers or values or said else mode; context = info['context'] if mode == 'wireVSS' else 'copied' if layers or values or said else 'sum'
# Rows made by syntacticChunker go into an archive that says so, with the hash of its weights, and no other rows do.
if said: assert bool(said.no_live_source) == bool(os.environ.get('CHUNKER')), 'Name in CHUNKER the weights that made the rows, or none for rows of the reader'
model = (calls.written(f.MODELS[reading]) if values else textvsa.written(f.MODELS[reading]) if said else f.MODELS[reading])({**menu, 'context': context}, info['roles'])
if layers and mode == 'toolVSS': model.blocks = model.blocks[:layers]
# LAYERS=2, for textVSA from nothing: as many layers of attention as toolVSS has, in place of five.
if os.environ.get('LAYERS'): assert said and fresh; model.blocks = model.blocks[:int(os.environ['LAYERS'])]
if not values and not said: model.enable_argument_context(prefix=True)
if fresh: assert not form and mode in ('wireVSS', 'textVSA'); print(dict(fresh=True, numbers=sum(p.numel() for p in model.parameters())), flush=True)
elif mode == 'wireVSS' and (os.environ.get('FORM') or not os.environ.get('START')): model.load_state_dict(widen(bare(state)), strict=True)
elif not os.environ.get('FORM') and not said: assert os.environ.get('START'), 'The starting model is a wireVSS: name the weights to start from'
# FORM asks what limits a policy, its size or the way it reads the request (compare3/size.md). Its part between the
# wires and the decision is made new in the size named, and everything around it, the same in both policies, starts
# from START whichever policy that is of:
#   sum:M:A:B       toolVSS with a sum of M numbers, a layer of A before it and one of B after it; today 192:384:384
#   blocks:N:P      wireVSS with N blocks of attention, today 5, and a table of P positions
# Only the toolVSS of few layers is written, for the page; of the other sizes nothing but the counts.
if form:
    from torch import nn
    W, (kind, *size) = 192, form; size = [int(x) for x in size]; torch.manual_seed(seed)
    assert mode == 'toolVSS' or kind == 'blocks'; assert not (mode == 'toolVSS' and kind == 'blocks') or size[1] == menu['positions']
    if kind == 'sum':
        M, A, B = size
        model.project = nn.Sequential(nn.Linear(W, A), nn.GELU(), nn.Linear(A, M))
        model.read = nn.Sequential(nn.LayerNorm(M+W), nn.Linear(M+W, B), nn.GELU(), nn.Linear(B, W), nn.LayerNorm(W))
    else:
        # Made new as well: the state loaded above is that of the released wireVSS.
        fresh = f.MODELS['wireVSS']({**menu, 'context': 'copied'}, info['roles'])
        model.blocks, model.read = fresh.blocks[:size[0]], fresh.read
        model.pos = nn.Embedding(size[1], W); nn.init.normal_(model.pos.weight, std=.02)
def seated(head, weights):
    # A start of another line of fits: each role of a link keeps what was learned for it, a role it never had starts at
    # zero, and so do the projections of the arguments chosen before, as they did in wireVSS when they were added.
    if head['roles'] != info['roles']:
        old, place = weights['messages.weight'], {r: i+1 for i, r in enumerate(head['roles'])}
        table = old.new_zeros((2*(len(info['roles'])+1), old.shape[1])); table[:2] = old[:2]
        for i, r in enumerate(info['roles'], 1):
            if r in place: table[2*i:2*i+2] = old[2*place[r]:2*place[r]+2]
        weights = {**weights, 'messages.weight': table}
    weights = bare(weights)
    return {**{k: torch.zeros_like(v).cpu() for k, v in model.state_dict().items() if k.startswith(('previous.', 'earlier.'))}, **weights}
# MARKS=keys: the calls and results of a request send nothing back into the sequence and mark the keys of what
# they point at (models/common/training/policy.py). The page then computes only the new positions of a step.
marks = os.environ.get('MARKS'); marks = None if marks == 'none' else marks; assert marks in (None, 'keys')
if marks: model.marks = True
if said and os.environ.get('SAID_FROM'): said.use_shared(os.environ['SAID_FROM'], model)
# START=weights.zip continues an earlier fit of this program; RATE sets the step size it resumes with.
if os.environ.get('START'):
    head, weights = f.unpack(Path(os.environ['START']).resolve()); assert form or head['mode'] == mode or values and head['mode'] == 'wireVSS'
    if form:
        own = ('project.', 'read.', 'blocks.', 'pos.')
        weights = {k: v for k, v in widen(seated(head, weights)).items() if not k.startswith(own)}
        missed = model.load_state_dict(weights, strict=False); assert not missed.unexpected_keys and all(k.startswith(own) for k in missed.missing_keys), missed
        print(dict(form=':'.join(form), numbers=sum(p.numel() for p in model.parameters()), new=sum(p.numel() for k, p in model.named_parameters() if k.startswith(own))), flush=True)
    elif values and head['mode'] == 'wireVSS':
        # wireVSA begins from what a wireVSS learned of reading the wires; its own way out is new.
        out_of = ('op.', 'role.', 'query.', 'previous.', 'earlier.'); missed = model.load_state_dict({k: v for k, v in seated(head, weights).items() if not k.startswith(out_of)}, strict=False)
        assert not missed.unexpected_keys and all(k.startswith(('write.', 'before.', 'key.', 'named.', 'query.')) for k in missed.missing_keys), missed
        print(dict(begunFrom=Path(os.environ['START']).name, numbers=sum(p.numel() for p in model.parameters()), new=sorted({k.split('.')[0] for k in missed.missing_keys})), flush=True)
    elif said:
        seated_w = seated(head, weights)
        if talk:
            cur = model.state_dict()
            matched = {k: v for k, v in seated_w.items() if k in cur and v.shape == cur[k].shape}
            skipped_keys = sorted(set(seated_w) - set(matched))
            missed = model.load_state_dict(matched, strict=False)
            assert not missed.unexpected_keys, missed
            print(dict(begunFrom=Path(os.environ['START']).name, loaded=len(matched), skipped=skipped_keys, missing=missed.missing_keys), flush=True)
        else:
            missed = model.load_state_dict(seated_w, strict=False); assert not missed.unexpected_keys and all(k.startswith(textvsa.INSIDE) for k in missed.missing_keys), missed
        said.begun(Path(os.environ['START']).resolve(), model)
    else: model.load_state_dict(seated(head, weights) if values else widen(seated(head, weights)), strict=True)
if wires: model.messages = algebra.Shared(model.messages, info['roles'], held=bool(os.environ.get('START') and head.get('wires')))
if reach: algebra.links_apart(model, info['roles'], sys.modules[next(c for c in type(model).__mro__ if 'conditioned_roles' in c.__dict__).__module__])
if order: algebra.read_by_links(model)
model = model.to(device)
if values: model.codes = values.table
if said: model.said = said
assert all(p.requires_grad for p in model.parameters()), 'Every part of the policy learns'
opt = torch.optim.AdamW(model.parameters(), lr=rate)
before = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}
def learned():
    # A part that a fit leaves as it was ends the fit with an error, whoever held it and whenever (owner, 26 December, 20:41:
    # how do you make sure not to forget). The word table had stood still for five days and nothing said so.
    still = [k for k, v in model.state_dict().items() if torch.equal(v.cpu(), before[k])]
    # What a fourth argument takes from the first learns only from calls with four, 272 of 3.9 million: thirty steps meet none.
    if smoke: rare = [k for k in still if k.startswith('earlier.')]; print(dict(notMetInThirtySteps=rare), flush=True); still = [k for k in still if k not in rare]
    assert not still, f'The fit left these parts as they were: {still}'
by = defaultdict(list)
for i, j in train: by[i].append(j)
print(dict(packs=len(packs), trained=len(train), otherNames=len(renamed), unseen=len(unseen), passes=passes, rate=rate, wordings=share, replaced=replaced_seen, parent=f.digest(parent)), flush=True)
start, n, halved = time.monotonic(), 0, 0
def unnamed():
    # The unseen requests once more, with other names in every one of them, the same each time.
    global others
    if not said or not hasattr(said, 'pool') or not unseen: return {}
    kept, said.lot, others = said.lot, np.random.default_rng(166), 1.; found = right(model, unseen); said.lot, others = kept, 0.; return dict(unseenOtherNames=found)
report = lambda k: print(dict(passes=k, step=n, seconds=round(time.monotonic()-start), trained=right(model, check),
                              otherNames=right(model, renamed), unseen=right(model, unseen), **unnamed()), flush=True)
report(0)
for k in range(1, passes+1):
    plan = []
    for i, js in by.items():
        js = rng.permutation(np.array(js)); js = js[np.argsort(sets[i].lens[js]//48, kind='stable')]
        # 24 rows in a step (or BATCH). Long rows take memory with the square of their length, so fewer of them: the fit of
        # 24 December, 14:36, ran out of memory on story rows of up to 1,452 where the longest had been 1,075.
        bs = int(os.environ.get('BATCH', 24))
        m = 0
        while m < len(js):
            longest = int(sets[i].lens[js[min(m+bs-1, len(js)-1)]])
            size = max(2, min(bs, int(bs*(700/max(700, longest))**2)))
            # A row is one snapshot of its sequence for each of its decisions, so the decisions count as well: the
            # fit of 25 December, 15:50, ran out of memory on rows of up to 1,118 with 12 to 15 decisions each,
            # nine of them in a step. At most 160 snapshots of 700 positions, fewer with the square of the length.
            budget = 160*(700/max(700, longest))**2
            while size > 1 and sets[i].actions[js[m:m+size]].sum() > budget: size -= 1
            plan.append((i, js[m:m+size])); m += size
    rng.shuffle(plan)
    # A trial takes the fifteen dearest steps first: what does not fit in memory shows in a minute and not in an hour.
    cost = lambda step: int(sets[step[0]].actions[step[1]].sum())*int(sets[step[0]].lens[step[1]].max())
    if smoke and not seconds: plan = sorted(plan, key=cost, reverse=True)[:15]+plan[:15]
    total = max_steps or passes*len(plan)
    timed = time.monotonic()
    for i, js in plan:
        if max_steps and n >= max_steps: break
        # A short rise, then a slow fall to a tenth over the whole fit.
        warmup = min(200, max(1, total//4)) if max_steps else 200
        for g in opt.param_groups: g['lr'] = rate*min(1, (n+1)/warmup)*(1-.9*n/total)
        # A step that does not fit in memory is done again in halves, each weighed by its share of the decisions, so
        # the step stays the same (25 December, 22:24: rows of up to 1,198 positions with marks on keys).
        pieces, whole_step = [js], int(sets[i].actions[js].sum())
        while True:
            opt.zero_grad(set_to_none=True)
            step_loss = 0.
            try:
                for piece in pieces:
                    a, b = batch(i, piece)
                    with autocast(): value = model.taught(*b) if values or said else f.loss(model, b, torch.ones(len(a), device=device))
                    assert torch.isfinite(value)
                    weight = len(a)/whole_step
                    step_loss += float(value.detach())*weight
                    (value*weight).backward()
                break
            except torch.OutOfMemoryError:
                value = b = None
                if use_cuda: torch.cuda.empty_cache()
                halved += 1
                if max(map(len, pieces)) == 1: raise
                pieces = [h for piece in pieces for h in ((piece[:len(piece)//2], piece[len(piece)//2:]) if len(piece) > 1 else (piece,))]
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1., error_if_nonfinite=True); opt.step(); n += 1
        if max_steps: print(dict(step=n, of=max_steps, loss=round(step_loss, 4), lr=round(opt.param_groups[0]['lr'], 6)), flush=True)
        if seconds and time.monotonic()-timed > seconds:
            if use_cuda: torch.cuda.synchronize()
            spent = time.monotonic()-timed
            print(dict(timed=n, of=len(plan), seconds=round(spent, 1), passSeconds=round(spent/n*len(plan))), flush=True); break
        if n % 2000 == 0: print(dict(step=n, of=total, seconds=round(time.monotonic()-start)), flush=True)
    report(k); learned(); print(dict(halved=halved, peakGiB=round(torch.cuda.max_memory_allocated()/2**30, 1) if use_cuda else 0.), flush=True)
    if smoke:
        found = []; print('trained rows still wrong, of 200:', 200-right(model, pick(train, 200, 165), found)[0], found[:1], flush=True); break
    if form and not (mode == 'toolVSS' and layers): continue
    dest = out.with_name(f'{out.name}-pass{k}.zip')
    # menu: the menu the archive was fitted with, which is wider than the parent's when tools were appended.
    folder_names = [str(p.relative_to(runs)) if p.is_relative_to(runs) else str(p) for p in folders]
    params = {**info['simulation'], **({'shown': shown} if shown else {}), **({'talk': True} if talk else {}), **({'courtesy': True} if os.environ.get('COURTESY') else {}), **({'syntacticChunker': f.digest(Path(os.environ['CHUNKER']).resolve())} if os.environ.get('CHUNKER') else {}), 'menu': menu['dataset'], 'execution': execution, 'source': f.digest(parent) if parent.exists() else None, 'corpus': 'smallTalk' if talk else 'mass38-repair112', 'seed': seed, 'lr': rate, **({'names': swap} if swap else {}),
              'steps': n, 'continues': Path(os.environ['START']).name if os.environ.get('START') else None, 'agreement': agreement, 'starts162': dict(trial=dest.stem, folders=folder_names, passes=k, leftOut=left_seen)}
    weights = {key: v.cpu() for key, v in model.state_dict().items() if not key.startswith(('messages.', *(textvsa.INSIDE if said else ())))}; weights['messages.weight'] = model.messages.weight.detach().cpu().clone()
    f.pack_weights(dest, weights,
        dict(mode=mode, dataset=menu['dataset'], variant='twice', roles=info['roles'], context=context, simulation=params, **(said.manifest() if said else {} if values else {'argumentContext': 'prefix'}), **({'marks': marks} if marks else {}), **({'wires': json.loads(algebra.table.read_text())} if wires else {}), **({'holes': True} if wires == 'holes' else {}), **({'links': reach} if reach else {}), **({'order': order} if order else {})))
    if said: said.write(dest, model)
    dest.with_suffix('.json').write_text(json.dumps(dict(name=dest.stem, mode=mode, params=params, sha256=f.digest(dest)))+'\n')
    print('written', dest.name, flush=True)
    if max_steps and n >= max_steps: break
# Trained rows the policy still gets wrong. They are read by hand: either the policy fails, or the taught steps are wrong.
if smoke: sys.exit()
found = []; sample = pick(train, 20000, 165); good = right(model, sample, found)
out.with_name(out.name+'-wrong.json').write_text(json.dumps(dict(sample=len(sample), right=good[0], wrong=found), indent=0)+'\n')
print(dict(trainedSample=len(sample), right=good[0]), flush=True)
