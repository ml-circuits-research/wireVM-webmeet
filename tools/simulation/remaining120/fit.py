"""Family-held training probes. No model exports or changes to policy decoding."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import gzip
import json
import sys

import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

here = Path(__file__).resolve().parent
root = here.parents[2]
digest = lambda b: sha256(b).hexdigest()
seed, passes, batch, width, rate = 731, 16, 1024, 24, 0.005
axes = ['calls', 'nodes', 'arrows']
# Keep the same features and architecture for the last two arms. Only the
# supervised row pool changes there. Every arm uses the same internal rows.
arms = dict(prefix=['prefix'], syntax=['prefix', 'syntax'],
            world=['prefix', 'syntax', 'world'], match=['prefix', 'syntax', 'world', 'match'])
arms['whole'] = arms['match']


def prefixes(actions):
    """Only previous operations in this transaction. No label is read ahead."""
    x = Counter()
    prior = None
    for action in [*actions, None]:
        values = dict(x)
        if prior is not None:
            values['last/' + prior] = 1
        yield values
        if action is not None:
            if prior is not None:
                x['pair/' + prior + '/' + action] += 1
            x['count/' + action] += 1
            x['length'] += 1
            prior = action


def weights(turns, keep):
    """Unit mass per family, then situation, representation, turn and prefix."""
    representations = Counter()
    sizes = Counter()
    family = Counter()
    for i in keep:
        row = turns[i]
        key = row['situation'], row['lane']
        if not sizes[key]:
            if not representations[key[0]]:
                family[row['parent']] += 1
            representations[key[0]] += 1
        sizes[key] += 1
    result = {}
    for i in keep:
        r = turns[i]
        key = r['situation'], r['lane']
        n = len(r['actions']) + 1
        result[i] = 1 / (family[r['parent']] * representations[key[0]] * sizes[key] * n)
    assert np.isclose(sum(v * (1 + len(turns[k]['actions'])) for k, v in result.items()), len(family))
    return result


def prepare(turns, labels):
    owners, episodes = {}, {}
    for r in turns:
        assert owners.setdefault(r['parent'], r['fold']) == r['fold']
        assert episodes.setdefault(r['situation'], r['parent']) == r['parent']
        assert r['fold'] in range(5)
    train_rows = [i for i, r in enumerate(turns) if r['fold']]
    held_rows = [i for i, r in enumerate(turns) if not r['fold']]
    whole = [i for i in train_rows if turns[i]['lane'] == 'whole']
    fit_weight = {**weights(turns, train_rows), **weights(turns, held_rows)}
    whole_weight = weights(turns, whole)
    names = {n: set() for n in arms['match']}
    for k in train_rows:
        r = turns[k]
        for g, values in r['features'].items():
            names[g].update(values)
        for history in prefixes(r['actions']):
            names['prefix'].update(history)
    columns = {}
    for g, keys in names.items():
        for key in sorted(keys):
            columns[g, key] = len(columns)
    # Restrict each training variant's columns to those it has actually seen.
    # The whole-only arm handles features unique to pieces by zeroing them.
    n = sum(len(r['actions']) + 1 for r in turns)
    x = np.zeros((n, len(columns)), np.float32)
    target = np.zeros(n, np.int64)
    left = np.zeros((n, 3), np.float32)
    row_id = np.zeros(n, np.int32)
    prefix = np.zeros(n, np.int32)
    alternate = {}
    def write(values, out):
        for g, block in values.items():
            for key, value in block.items():
                j = columns.get((g, key))
                if j is not None:
                    out[j] = value
    pos = 0
    for i, r in enumerate(turns):
        actions = r['actions']
        write(r['features'], x[pos])
        current = x[pos].copy()
        alt = None
        if not r['fold'] and r.get('projected') is not None:
            alt = np.zeros_like(current)
            write(r['projected'], alt)
        for t, seen in enumerate(prefixes(actions)):
            x[pos] = current
            write({'prefix': seen}, x[pos])
            if alt is not None:
                alternate[pos] = alt.copy()
                write({'prefix': seen}, alternate[pos])
            # Label access is confined to targets, never feature construction.
            rest = actions[t:]
            target[pos] = labels.index(rest[0]) if rest else 0
            left[pos] = len(rest), rest.count('tool.draw-node'), rest.count('tool.draw-arrow')
            row_id[pos], prefix[pos] = i, t
            pos += 1
    assert pos == n and labels[0] == 'STOP' and np.array_equal(target == 0, left[:, 0] == 0)
    held = np.flatnonzero(np.isin(row_id, held_rows))
    training = np.flatnonzero(np.isin(row_id, train_rows))
    short = np.flatnonzero(np.isin(row_id, whole))
    assert set(row_id[held]).isdisjoint(set(row_id[training]))
    assert len(held) + len(training) == n
    test = x[held].copy()
    for j, key in enumerate(held):
        if key in alternate:
            test[j] = alternate[key]
    def scale(w):
        return np.array([w.get(i, 0) for i in row_id], np.float32)
    return dict(columns=columns, x=torch.from_numpy(np.log1p(x)), alternate=torch.from_numpy(np.log1p(test)),
                y=torch.from_numpy(target), left=torch.from_numpy(left), row=row_id, prefix=prefix,
                fit=training, whole=short, held=held, weight=scale(fit_weight), one=scale(whole_weight),
                parents=dict(Counter(owners.values())))


def learn(data, arm, classes):
    one = arm == 'whole'
    train = data['whole' if one else 'fit']
    weight = data['one' if one else 'weight']
    w = torch.from_numpy(weight / weight[train].mean())
    names = [v for (g, _), v in data['columns'].items() if g in arms[arm]]
    if one:
        used = torch.any(data['x'][train] != 0, dim=0).tolist()
        names = [k for k in names if used[k]]
    x = data['x'][:, names].contiguous()
    y, left = data['y'], data['left']
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    net = nn.Sequential(nn.Linear(len(names), width), nn.Tanh(), nn.Linear(width, classes + 3))
    optimizer = torch.optim.AdamW(net.parameters(), lr=rate)
    curve = []
    for _ in range(passes):
        order = rng.permutation(train)
        totals = np.zeros(2)
        for start in range(0, len(order), batch):
            rows = order[start:start + batch]
            z = net(x[rows])
            op = F.cross_entropy(z[:, :classes], y[rows], reduction='none')
            remaining = F.poisson_nll_loss(F.softplus(z[:, classes:]), left[rows],
                                           log_input=False, reduction='none').mean(dim=1)
            optimizer.zero_grad(set_to_none=True)
            ((op + remaining) * w[rows]).mean().backward()
            optimizer.step()
            totals += [float((loss.detach() * w[rows]).sum()) for loss in (op, remaining)]
        curve.append((totals / len(train)).tolist())
    def evaluate(features):
        with torch.no_grad():
            z = net(features)
            assert torch.isfinite(z).all()
            return z[:, :classes].softmax(1).numpy(), F.softplus(z[:, classes:]).numpy()
    recorded = evaluate(x[data['held']])
    projected = evaluate(data['alternate'][:, names].contiguous())
    return dict(columns=names, decisions=len(train), objectiveByPass=curve), recorded, projected


def statistics(truth, predictions, index):
    idx = np.flatnonzero(index)
    if not len(idx):
        return {'n': 0}
    labels, remaining, weight = truth
    labels, remaining, weight = labels[idx], remaining[idx], weight[idx].astype(np.float64)
    probs, estimates = (x[idx] for x in predictions)
    actual, guess = labels == 0, probs.argmax(axis=1)
    decided = guess == 0
    early, late = decided & ~actual, ~decided & actual
    ce = -np.log(probs[np.arange(len(idx)), labels].clip(min=np.finfo(probs.dtype).tiny))
    error = estimates - remaining
    return dict(n=len(idx), stops=int(actual.sum()), nextCorrect=int((guess == labels).sum()),
                early=int(early.sum()), late=int(late.sum()),
                earlyWork={k: int(v) for k, v in zip(axes, remaining[early].sum(0))},
                meanProbabilityStop=float(probs[:, 0].mean()),
                stopBrier=float(np.mean((probs[:, 0] - actual) ** 2)),
                crossEntropy=float(ce.mean()), familyCrossEntropy=float(np.average(ce, weights=weight)),
                mae={k: float(v) for k, v in zip(axes, np.abs(error).mean(0))},
                bias={k: float(v) for k, v in zip(axes, error.mean(0))},
                familyMAE={k: float(v) for k, v in zip(axes, np.average(np.abs(error), axis=0, weights=weight))})


def breakdown(turns, data):
    held = data['held']
    prefix = data['prefix'][held]
    rows = [turns[i] for i in data['row'][held]]
    def mask(fn):
        return np.array([bool(fn(r)) for r in rows])
    actual = data['left'].numpy()[held]
    mapped = mask(lambda r: 'projected' in r)
    result = {'all': np.ones(len(held), bool), 'initial': prefix == 0,
              'afterOne': prefix == 1, 'afterSeveral': prefix > 1,
              'nodesRemain': actual[:, 1] > 0, 'arrowsRemain': actual[:, 2] > 0,
              'noEdits': mask(lambda r: r['edits'] == 0),
              'single': mask(lambda r: r['edits'] == 1), 'multiple': mask(lambda r: r['edits'] > 1),
              'pieces': mask(lambda r: r['lane'] == 'pieces'),
              'whole': mask(lambda r: r['lane'] == 'whole'),
              'wholeMulti': mask(lambda r: r['lane'] == 'whole' and r['goals'] > 1),
              'piecesLater': mask(lambda r: r['lane'] == 'pieces' and r['turn'] > 0),
              'piecesFirst': mask(lambda r: r['lane'] == 'pieces' and r['turn'] == 0),
              'afterNode': np.array([p > 0 and r['actions'][p-1] == 'tool.draw-node' for p, r in zip(prefix, rows)]),
              'afterArrow': np.array([p > 0 and r['actions'][p-1] == 'tool.draw-arrow' for p, r in zip(prefix, rows)]),
              'intact': mask(lambda r: r.get('runtime') == 'intact'),
              'matched': mapped,
              'matchedDifferent': mask(lambda r: 'projected' in r and not r['comparison']['sameSOP']),
              'matchedSame': mask(lambda r: 'projected' in r and r['comparison']['sameSOP']),
              'matchedReachable': mask(lambda r: 'projected' in r and not r['comparison']['missing'])}
    for name in sorted({r['status'] for r in rows}):
        result['whole/' + name] = mask(lambda r: r['lane'] == 'whole' and r['status'] == name)
    return result


def main(folder):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    output = folder / 'fit'
    assert not output.exists(), 'Use a fresh capture directory'
    source = folder / 'capture.json'
    meta = json.loads(source.read_bytes())
    assert meta['study'] == 'remaining120' and meta['trainingShards'] == [1, 2, 3, 4] and meta['internalShard'] == 0
    for k, v in meta['files'].items():
        if k.startswith('tools/simulation/remaining120/'):
            assert digest((root/k).read_bytes()) == v
    raw = (folder / 'turns.jsonl.gz').read_bytes()
    assert digest(raw) == meta['outputs']['turns']['compressed']
    plain = gzip.decompress(raw)
    assert digest(plain) == meta['outputs']['turns']['raw']
    turns = [json.loads(row) for row in plain.splitlines()]
    assert len(turns) == meta['outputs']['turns']['count']
    data = prepare(turns, meta['labels'])
    test = data['held']
    truth = data['y'].numpy()[test], data['left'].numpy()[test], data['weight'][test]
    assert len(data['row']) == sum(meta['operations'].values())
    assert np.bincount(data['y'].numpy()).tolist() == [meta['operations'][key] for key in meta['labels']]
    groups = breakdown(turns, data)
    arrays = dict(turn=data['row'][test], prefix=data['prefix'][test], weight=truth[2],
                  target=truth[0], residual=truth[1], matched=groups['matched'])
    reports = {}
    for arm in arms:
        training, recorded, projected = learn(data, arm, len(meta['labels']))
        base = {k: statistics(truth, recorded, mask) for k, mask in groups.items()}
        alternate = {k: statistics(truth, projected, mask) for k, mask in groups.items() if k.startswith('matched')}
        chosen, other = recorded[0].argmax(1), projected[0].argmax(1)
        changed = (chosen != other)
        assert not changed[~groups['matched']].any()
        if arm == 'prefix':
            assert not changed.any()
        assert not changed[groups['matchedSame']].any()
        scope = groups['matched']
        reports[arm] = dict(training=training, scores=base, paired=alternate,
                            changed=int(changed[scope].sum()),
                            wins=int(((chosen != truth[0]) & (other == truth[0]) & scope).sum()),
                            losses=int(((chosen == truth[0]) & (other != truth[0]) & scope).sum()))
        arrays.update({arm+'_op': recorded[0], arm+'_counts': recorded[1],
                       arm+'_paired_op': projected[0][scope], arm+'_paired_counts': projected[1][scope]})
        print(arm, base['all'], 'whole multi', base['wholeMulti'], flush=True)
    summary = dict(study='remaining120', capture=digest(source.read_bytes()), method=digest(Path(__file__).read_bytes()),
                   seed=seed, passes=passes, batch=batch, width=width, rate=rate, torch=torch.__version__, numpy=np.__version__,
                   labels=meta['labels'], axes=axes, held=len(test), fit=len(data['fit']), parents=data['parents'],
                   columns=list(data['columns']), reports=reports)
    output.mkdir()
    with (output / 'held.npz').open('xb') as stream:
        np.savez_compressed(stream, **arrays)
    summary['predictions'] = digest((output / 'held.npz').read_bytes())
    (output / 'fit.json').write_text(json.dumps(summary, indent=2, allow_nan=False)+'\n')


if __name__ == '__main__':
    assert len(sys.argv) == 2, 'Usage: python -B fit.py CAPTURE_DIRECTORY'
    main(Path(sys.argv[1]))
