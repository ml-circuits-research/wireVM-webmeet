"""Continue wireVSS from repair112 on its full schedule plus the starts162 rows.
usage: fit.py pack SCENE FOLDER | fit.py fit OUT.zip PACK [PACK ...]"""
from collections import Counter
from pathlib import Path
import importlib.util, json, math, os, sys, time
import numpy as np
here = Path(__file__).resolve().parent
root = here.parents[2]
runs, logs = root/'runs', root/'tests/lineage/simulation'
sys.path.insert(0, str(here.parent))
seed, passes, rate, repeat = 731, 3, .00015, 2

def pack(scene, folder):
    from fit31.prepare import prepare, digest
    os.environ.update(WEBMEET_ACK='1', WEBMEET_ORDERED='1', WEBMEET_NOMINAL_SPANS='1', WEBMEET_COMPOSE_KNOWLEDGE='1',
                      WEBMEET_COMMITTED_HISTORY='1', NODE_OPTIONS='--import '+str(here/'hooks.mjs'))
    folder.mkdir(parents=True)
    rows = sum(1 for _ in scene.open())
    (folder/'overlap.json').write_text(json.dumps(dict(accepted=digest(scene), rows=rows, excludeParents=[])))
    prepare('input4', scene, folder, joint=True)

def fit(dest, extra):
    import torch
    spec = importlib.util.spec_from_file_location('mass', here.parent/'mass38/train.py')
    mass = importlib.util.module_from_spec(spec); spec.loader.exec_module(mass)
    f = mass.f
    assert not dest.exists()
    torch.manual_seed(seed); torch.set_num_threads(2)
    parent = runs/'repair112/wireVSS-mass38-repair112-731-joint.zip'
    meta = f.read(parent.with_suffix('.json'))
    assert f.digest(parent) == meta['sha256']
    info, state = f.unpack(parent)
    schedule = f.read(logs/'repair112/schedule.json')
    base = len(schedule['sources'])
    sources = list(schedule['sources']) + [str(p.resolve().relative_to(runs)) for p in extra]
    sets, scales, coverage, counts = [], {}, {}, Counter()
    for i, name in enumerate(sources):
        b, m, mask = f.data(runs/name/'input4', info)
        mask = np.ones(len(b.gold), np.float32) if mask is None else mask
        menu = m['menu']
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
    print('rows', sum(c['rows'] for c in coverage.values()), 'new', sum(coverage[sources[i]]['rows'] for i in new), flush=True)
    model = f.MODELS['wireVSS']({**menu, 'context': info['context']}, info['roles'])
    model.enable_argument_context(prefix=True)
    model.load_state_dict(state, strict=True)
    model = model.cuda()
    for part in (model.words, model.lexical): part.requires_grad_(False)
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=rate)
    rng = np.random.default_rng(seed)
    log, start, done, total_steps = [], time.monotonic(), 0, None
    for epoch in range(passes):
        plan = []
        for k, (b, _) in enumerate(sets):
            for _ in range(repeat if k in new else 1):
                ids = rng.permutation(len(b.actions))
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
            if os.environ.get('SMOKE') and step >= 40: print('smoke', float(value.detach()), torch.cuda.max_memory_allocated()/2**30); return
            done += 1; n += len(which); total += float(value.detach())*len(which)
            if step % 500 == 0: print(epoch, step, len(plan), round(total/n, 4), round(time.monotonic()-start), flush=True)
        log.append(dict(epoch=epoch+1, decisions=n, loss=total/n, seconds=time.monotonic()-start))
        print(log[-1], flush=True)
    params = {**info['simulation'], 'source': f.digest(parent), 'corpus': 'mass38-repair112', 'seed': seed, 'passes': passes,
              'lr': rate, 'decay': 'cosine', 'steps': done, 'profileBalance': balance,
              'starts162': dict(repeat=repeat, traces={sources[i]: coverage[sources[i]]['trace'] for i in new})}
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
