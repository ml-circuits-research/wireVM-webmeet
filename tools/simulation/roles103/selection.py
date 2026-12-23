"""Reconstruct the control's first epoch and choose a graded drawing batch."""
import json
from hashlib import sha256
from subprocess import check_output
from collections import Counter
import numpy as np

if __package__:
    from .registry import digest, encode, here, lineage, read, runs, source, token
else:
    from registry import digest, encode, here, lineage, read, runs, source, token


def first_epoch(doc):
    stage, mode = doc['stage'], doc['mode']
    report = runs/stage/f'{mode}-mass38-{stage}-731-joint.json'
    params = read(report)['params']
    assert params['source'] == doc['parent'] and params['relabel'] == doc['schedule']
    rng = np.random.default_rng(params['seed'])
    plan = []
    for i, name in enumerate(doc['packs']):
        with np.load(runs/name/'input4.npz', allow_pickle=False) as z:
            assert not z['dev'].any()
            length = z['lens']
        ids = rng.permutation(len(length))
        ids = ids[np.argsort(length[ids]//48, kind='stable')]
        for j in range(0, len(ids), 24):
            plan.append((i, ids[j:j+24]))
    rng.shuffle(plan)
    trace = sha256(json.dumps([(k, r.tolist()) for k, r in plan],sort_keys=True).encode()).hexdigest()
    assert trace == params['schedule'][0], 'Different schedule or nonstandard bucketing'
    return params, digest(report), plan


def prefix(a, menu, row, step):
    """Decode an actual causal prefix using the same absolute wire addresses."""
    begin = int(a['lens'][:row].sum())
    symbols = np.concatenate([np.arange(1, menu['constants']+1), a['wire'][begin:begin+step]])
    edges = []
    for pos, code in enumerate(symbols):
        lo, hi = a['offset'][code:code+2]
        for dest, role in a['edges'][lo:hi].tolist():
            assert 0 <= dest < len(symbols)
            edges.append([pos, dest, role])
    return dict(size=len(symbols), edges=edges)


def choose(doc):
    """First complete drawing batch with multiple formerly shared edge codes.

    Selection sees the historical RNG, operation labels and visible edge
    codes only. No grade, fitted logits or case texts are read.
    """
    params, report, plan = first_epoch(doc)
    schedule = lineage/doc['stage']/'schedule.json'
    assert digest(schedule) == doc['schedule']
    entries = read(schedule)['sources']
    assert token(entries) == doc['sources']
    keys = list(doc['packs'])
    for index, (k, ids) in enumerate(plan):
        key = keys[k]
        if len(ids) != 24 or not doc['packs'][key]['stats']['first']:
            continue
        a, menu, proof = source(key, entries[key])
        assert all(doc['packs'][key][name] == value for name,value in proof.items())
        gold = a['gold']
        keep = np.isin(gold[:, 0], ids)
        counts = Counter(menu['ops'][i] or 'STOP' for i in gold[keep, 2])
        if any(k!='STOP' and not k.startswith('tool.draw-') for k in counts):
            continue
        if counts['STOP'] == len(gold[keep]):
            continue
        begin = np.cumsum(np.bincount(gold[:, 0]))-np.bincount(gold[:, 0])
        for j, row in enumerate(ids.tolist()):
            step = int(gold[begin[row], 1])
            initial = prefix(a, menu, row, step)
            added = sorted(set(r for _, _, r in initial['edges']).intersection(doc['added']))
            if len(added)<2:
                continue
            return dict(control=report, epoch=0, tracedSchedule=params['schedule'][0],
                        seed=params['seed'], lr=params['lr'], pack=key, index=index, rows=ids.tolist(),
                        source=proof, operations=dict(counts), first=dict(batchIndex=j, row=row,
                        step=step, roles=added, prefix=token(initial))), initial, a, menu, entries[key]
    raise ValueError('No suitable drawing batch in the registered control')


def javascript(path, doc, initial):
    """Compare all archive role slots and the exact selected causal graph."""
    result = json.loads(check_output(['node', here/'parity.mjs', path, '--prefix'], input=encode(initial)))
    before = {k:i+1 for i,k in enumerate(doc['before'])}
    after = {k:i+1 for i,k in enumerate(doc['roles'])}
    unknown = result['unknown']
    assert unknown not in after and result['roles'] == token(doc['roles'])
    keys = [*doc['roles'], unknown]
    mapped = [[2*i, 2*i+1, before.get(k,0), after.get(k,0)] for i,k in enumerate(keys)]
    assert result['all']['mapping'] == token(mapped)
    target = [[src,dst,before.get(k,0),after.get(k,0)] for src,dst,k in initial['edges']]
    assert result['prefix']['mapping'] == token(target)
    return result
