"""Continue wireVSS from repair112 on its full schedule plus the starts162 rows, with learned name links between request and drawing.
usage: fit.py pack SCENE FOLDER | fit.py fit OUT.zip PACK [PACK ...]"""
from collections import Counter
from pathlib import Path
import hashlib, importlib.util, json, math, os, sys, time
import numpy as np
here = Path(__file__).resolve().parent
root = here.parents[2]
runs, logs = (root/'runs').resolve(), root/'tests/lineage/simulation'   # in a second checkout runs is a link
sys.path.insert(0, str(here.parent))
# Earlier packs open with a lookup in 160,040 of 233,128 rows and with a new node in 9,133. The new rows are
# seen three times a pass, so that drawing from nothing is not a rarity.
seed, passes, rate, repeat = 731, 4, .00015, 3

def pack(scene, folder):
    from fit31.prepare import prepare, digest
    os.environ.update(WEBMEET_ACK='1', WEBMEET_ORDERED='1', WEBMEET_NOMINAL_SPANS='1', WEBMEET_COMPOSE_KNOWLEDGE='1',
                      WEBMEET_COMMITTED_HISTORY='1', WEBMEET_EXECUTION=os.environ.get('WEBMEET_EXECUTION', '20'), NODE_OPTIONS='--import '+str(here/'hooks.mjs'))
    folder.mkdir(parents=True)
    if os.environ.get('WEBMEET_CHUNKER'): os.environ['WEBMEET_WORDS'] = str(folder/'words.jsonl')
    # The version of execution the rows are packed for; a fit reads it and writes it into its weights.
    (folder.parent/'execution.txt').write_text(os.environ['WEBMEET_EXECUTION']+'\n')
    # The list of words the policy is shown goes with the packs, and from them into the archive.
    if os.environ.get('WEBMEET_SHOWN'): (folder.parent/'shown-words.json').write_bytes(Path(os.environ['WEBMEET_SHOWN']).read_bytes())
    rows = sum(1 for _ in scene.open())
    (folder/'overlap.json').write_text(json.dumps(dict(accepted=digest(scene), rows=rows, excludeParents=[])))
    prepare('input4', scene, folder, joint=True)
    link(folder)

def link(folder):
    # Where a name in the request equals a name on the drawing. The learned
    # relation of match110: it starts at zero and gives no answer by itself.
    from match110.links import arrays
    rows = [json.loads(l) for l in (folder/'input4.jsonl').open()]
    if rows and 'links' in rows[0]:
        # Written by the encoder with the code of the page: one list of (wire, node, relation) per row.
        sizes = np.array([len(r['links']) for r in rows], np.int32)
        edges = np.array([t for r in rows for t in r['links']], np.int64).reshape(-1, 3)
        np.savez_compressed(folder/'links.npz', sizes=sizes, edges=edges)
        return
    menu = json.loads((folder/'input4.json').read_bytes())['menu']
    with np.load(folder/'input4.npz', allow_pickle=False) as z:
        a = {k: z[k] for k in ('wire', 'gold', 'lens', 'types', 'sizes', 'offset', 'atoms', 'edges', 'memory')}
    sizes, edges = arrays(a, menu['constants'])
    np.savez_compressed(folder/'links.npz', sizes=sizes, edges=edges)

def relations(info, state, sources, extra):
    from match110.adapter import Training, metadata
    from match110.links import VERSION
    known = json.loads((here.parents[2]/'models/wireVSS/weights/starting/links-registry.json').read_bytes())
    assert known['version'] == VERSION and known['complete']
    files = {k: runs/'match110/repair112'/v['file'] for k, v in known['packs'].items()}
    files.update({name: runs/name/'links.npz' for name in extra})
    parts, roles = {}, set()
    for name in sources:
        with np.load(files[name], allow_pickle=False) as z: parts[name] = z['edges'], z['sizes'].astype(np.int64)
        roles.update(np.unique(parts[name][0][:, 2]).tolist())
    doc = dict(version=VERSION, roles=sorted(roles), base='repair112', extra=extra)
    t = Training.__new__(Training)
    t.doc, t.packs = doc, {}
    codes = info['roles']+doc['roles']
    assert max(info['roles']) < 2**32 <= min(doc['roles'])
    t.info = {**info, 'roles': codes}
    place = {r: i+1 for i, r in enumerate(codes)}
    old = state['messages.weight']
    assert len(old) == 2*(len(info['roles'])+1)
    wide = old.new_zeros((2*(len(codes)+1), old.shape[1])); wide[:len(old)] = old
    t.state = {**state, 'messages.weight': wide}
    for name, (edges, sizes) in parts.items():
        values, which = np.unique(edges[:, 2], return_inverse=True)
        edges[:, 2] = np.array([place[v] for v in values], np.int64)[which]
        t.packs[name] = edges, sizes, np.cumsum(sizes)-sizes
    return t, metadata(doc)

def relations_for(folder, place):
    from match110.adapter import Training
    t = Training.__new__(Training)
    with np.load(folder/'links.npz', allow_pickle=False) as z: edges, sizes = z['edges'], z['sizes'].astype(np.int64)
    edges[:, 2] = [place.get(r, 0) for r in edges[:, 2].tolist()]
    t.packs = {'x': (edges, sizes, np.cumsum(sizes)-sizes)}
    return t

def fit(dest, extra):
    import torch
    spec = importlib.util.spec_from_file_location('mass', here.parent/'mass38/train.py')
    mass = importlib.util.module_from_spec(spec); spec.loader.exec_module(mass)
    f = mass.f
    assert not dest.exists()
    torch.manual_seed(seed); torch.set_num_threads(2)
    parent = here.parents[2]/'models/wireVSS/weights/starting/wireVSS-mass38-repair112-731-joint.zip'
    meta = f.read(parent.with_suffix('.json'))
    assert f.digest(parent) == meta['sha256']
    info, state = f.unpack(parent)
    schedule = f.read(logs/'repair112/schedule.json')
    base = len(schedule['sources'])
    sources = list(schedule['sources']) + [str(p.resolve().relative_to(runs)) for p in extra]
    relation, agreement = relations(info, state, sources, sources[base:])
    sets, scales, coverage, counts = [], {}, {}, Counter()
    for i, name in enumerate(sources):
        b, m, mask = f.data(runs/name/'input4', info)
        mask = np.ones(len(b.gold), np.float32) if mask is None else mask
        menu = m['menu']
        assert len(relation.packs[name][1]) == len(b.actions)
        ops = Counter(menu['ops'][k] or 'STOP' for k in b.gold[mask>0, 2])
        counts.update(ops)
        coverage[name] = dict(rows=len(b.actions), decisions=len(mask), trace=m['trace'], operations=ops)
        entry = schedule['sources'].get(name, {})
        if 'weights' in entry:
            path = logs/entry['weightFile'] if 'weightFile' in entry else logs/'lookup41/balanced45'/(Path(name).name+'.f32')
            assert f.digest(path) == entry['weights']
            scales[i] = np.repeat(np.fromfile(path, dtype='<f4'), b.actions)
        sets.append((b, mask))
    bonuses, balance = mass.directional_bonus(sets, menu)
    for i in scales: bonuses[i] *= scales[i]
    new = set(range(base, len(sources)))
    # One written request in twelve is never trained on. After every pass the same measure is taken
    # on it and on as many trained ones: both low, train longer; only this one low, write more variety.
    apart = {}
    for i in new:
        families = [json.loads(l)['parent'] for l in (runs/sources[i]/'input4.jsonl').open()]
        assert len(families) == len(sets[i][0].actions)
        apart[i] = np.array([int(hashlib.sha256(p.encode()).hexdigest()[:8], 16) % 12 == 0 for p in families])
    def learned(held, limit=1500):
        pool = np.array([(i, j) for i in sorted(new) for j in np.flatnonzero(apart[i] == held)])
        pool = pool[np.random.default_rng(162).permutation(len(pool))[:limit]]
        right = first = 0
        model.eval()
        for i in sorted(new):
            rows = np.sort(pool[pool[:, 0] == i, 1])
            for part in (rows[n:n+24] for n in range(0, len(rows), 24)):
                b = sets[i][0]; batch = b.batch(part)
                a = np.repeat(np.arange(len(part)), b.actions[part])
                enc, inp, types, pos, y = relation.attach(sources[i], part, a, batch)
                with torch.no_grad(), torch.autocast('cuda', dtype=torch.bfloat16):
                    o, v = model(model.embed(*enc), inp, types, pos, y[:, 1], y[:, 2], previous=y[:, 3:-1])
                op = (o.argmax(-1) == y[:, 2]).cpu().numpy()
                good = op & ((v.argmax(-1) == y[:, 3:]) | (y[:, 3:] < 0)).all(1).cpu().numpy()
                for r in range(len(part)): m = np.flatnonzero(a == r); right += good[m].all(); first += op[m[0]]
        model.train()
        return dict(requests=len(pool), exact=int(right), firstTool=int(first))
    print('rows', sum(c['rows'] for c in coverage.values()), 'new', sum(coverage[sources[i]]['rows'] for i in new), flush=True)
    info, state = relation.info, relation.state
    model = f.MODELS['wireVSS']({**menu, 'context': info['context']}, info['roles'])
    model.enable_argument_context(prefix=True)
    model.load_state_dict(state, strict=True)
    model = model.cuda()
    for part in (model.words, model.lexical): part.requires_grad_(False)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=rate)
    rng = np.random.default_rng(seed)
    log, start, done, total_steps = [], time.monotonic(), 0, None
    for epoch in range(1 if os.environ.get('SMOKE') else passes):
        plan = []
        for k, (b, _) in enumerate(sets):
            for _ in range(repeat if k in new else 1):
                ids = rng.permutation(len(b.actions))
                if k in new: ids = ids[~apart[k][ids]]
                ids = ids[np.argsort(b.lens[ids]//48, kind='stable')]
                plan.extend((k, ids[j:j+24]) for j in range(0, len(ids), 24))
        rng.shuffle(plan)
        total_steps = total_steps or len(plan)*passes
        n = total = 0
        model.train()
        for step, (k, ids) in enumerate(plan):
            b, mask = sets[k]
            batch = b.batch(ids)
            a, j = np.where(np.arange(max(b.actions[ids])) < b.actions[ids, None])
            which = b.before[ids[a]]+j
            assert len(which) == len(batch[-1])
            batch = relation.attach(sources[k], ids, a, batch)
            cuda = lambda x: torch.as_tensor(x, device='cuda', dtype=torch.float32)
            for g in opt.param_groups: g['lr'] = rate*(.05+.95*.5*(1+math.cos(math.pi*done/total_steps)))
            opt.zero_grad(set_to_none=True)
            with torch.autocast('cuda', dtype=torch.bfloat16):
                bonus = torch.zeros((len(which), batch[-1].shape[1]-3), device='cuda')
                bonus[:, 1] = cuda(bonuses[k][which])
                mass_ = cuda(scales[k][which]) if k in scales else torch.ones(len(which), device='cuda')
                value = f.loss(model, batch, mass_, operation_mask=cuda(mask[which]), argument_bonus=bonus)
            assert torch.isfinite(value)
            value.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1., error_if_nonfinite=True)
            opt.step()
            if os.environ.get('SMOKE') and step >= 40: print('smoke', float(value.detach()), torch.cuda.max_memory_allocated()/2**30, flush=True); break
            done += 1; n += len(which); total += float(value.detach())*len(which)
            if step % 500 == 0: print(epoch, step, len(plan), round(total/n, 4), round(time.monotonic()-start), flush=True)
        log.append(dict(epoch=epoch+1, decisions=n, loss=total/n, seconds=time.monotonic()-start, trained=learned(False), apart=learned(True)))
        print(log[-1], flush=True)
    params = {**info['simulation'], 'source': f.digest(parent), 'corpus': 'mass38-repair112', 'seed': seed, 'passes': passes,
              'lr': rate, 'decay': 'cosine', 'steps': done, 'profileBalance': balance, 'agreement': agreement,
              'starts162': dict(repeat=repeat, traces={sources[i]: coverage[sources[i]]['trace'] for i in new})}
    # COURTESY=1: the rows teach the courtesy choices of the reply tool; the loader then enables them (load.mjs).
    if os.environ.get('COURTESY'): params['courtesy'] = True
    f.pack_weights(dest, {k: v.cpu() for k, v in model.state_dict().items()},
        dict(mode='wireVSS', dataset=menu['dataset'], variant='twice', roles=info['roles'], context=info['context'],
             simulation=params, argumentContext='prefix'))
    check, after = f.unpack(dest)
    assert check['simulation'] == params and set(after) == set(state)
    report = dict(name=dest.stem, mode='wireVSS', params=params, coverage=coverage, ops=counts,
                  missing=[op for op in menu['ops'][1:] if not counts[op]], log=log, sha256=f.digest(dest))
    with dest.with_suffix('.json').open('x') as fp: json.dump(report, fp, indent=2)
    print(dest, report['sha256'], flush=True)

if __name__ == '__main__':
    if sys.argv[1] == 'pack': pack(Path(sys.argv[2]).resolve(), Path(sys.argv[3]).resolve())
    else: fit(Path(sys.argv[2]).resolve(), list(map(Path, sys.argv[3:])))
