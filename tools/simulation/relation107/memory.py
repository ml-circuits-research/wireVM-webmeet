"""Count actual batch shapes and resident pack tensors without loading a model.

Static bytes are the vectors and padded int16 terms retained by Batches. The
dynamic measures are shape/work comparisons, not CUDA peak memory estimates.
"""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
import sys
from zipfile import ZipFile

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from quantity100.training import digest, lineage, parent_hash, read, root, runs
from relation107.adapter import Training, overlay_digest
from relation107.pack import control_hash


def shapes(a, constants, capacity, vector):
    lens, gold, sizes = (a[k] for k in ('lens','gold','sizes'))
    assert not a['dev'].any() and len(lens) == len(np.unique(gold[:, 0]))
    assert np.all(lens <= capacity) and np.all(gold[:, 1] < lens[gold[:, 0]])
    resident = len(sizes)*(vector+2*int(sizes.max()))
    begin = (lens.cumsum()-lens)[gold[:, 0]]
    references = np.r_[0, np.diff(a['offset'])[a['wire']].cumsum()]
    total = a['offset'][constants+1]-a['offset'][1]
    edges = references[begin+gold[:, 1]]-references[begin]+total
    n = np.bincount(gold[:, 0], minlength=len(lens))
    graph = np.bincount(gold[:, 0], weights=edges, minlength=len(lens)).astype('i8')
    return lens, n, graph, resident


def read_shapes(key, c, capacity, projected=None):
    path = runs/key/'input4.npz'
    with ZipFile(path) as f, f.open('vectors.npy') as stream:
        assert np.lib.format.read_magic(stream) == (1,0)
        shape, _, dtype = np.lib.format.read_array_header_1_0(stream)
        vector = shape[1]*dtype.itemsize
    with np.load(path, allow_pickle=False) as z:
        original = shapes(z, c, capacity, vector)
    if not projected:
        return original
    current = shapes(projected.overlay.arrays(key, vectors=False), c, capacity, vector)
    assert np.array_equal(current[1], original[1])
    assert (current[0] >= original[0]).all()
    return original, current


def distribution(values):
    return dict(total=int(values.sum()), maximum=int(values.max()),
                p50=int(np.percentile(values, 50)), p95=int(np.percentile(values, 95)),
                p99=int(np.percentile(values, 99)))


def stats(shapes, names, plans, c):
    resident = sum(row[3] for row in shapes)
    values = np.concatenate([row[0] for row in shapes])
    matrices, worst = [], {}
    for epoch, plan in enumerate(plans):
        for k, ids in plan:
            local, actions, edges, _ = shapes[k]
            width = int(local[ids].max())
            n = int(actions[ids].sum())
            actual = int(actions[ids] @ local[ids].astype('i8'))
            labels = dict(positions=width, decisions=n, graphEdges=int(edges[ids].sum()),
                          paddedPositions=n*width, paddedWithPublic=n*(width+c),
                          actualPositions=actual, attentionCells=n*width**2)
            matrices.append(list(labels.values()))
            for field, value in labels.items():
                if field not in worst or worst[field]['value'] < value:
                    worst[field] = dict(value=value, epoch=epoch+1, key=names[k], rows=ids.tolist())
    array = np.array(matrices, dtype='i8')
    totals = {k: distribution(array[:, j]) for j, k in enumerate(labels)}
    return dict(rows=distribution(values), residentBytes=int(resident), batches=len(matrices),
                paddingFraction=1-totals['actualPositions']['total']/totals['paddedPositions']['total'],
                distribution=totals, worst=worst)


def group(lengths):
    # Match mass38/train.py and its exact per-epoch SHA, including final short batches.
    rng = np.random.default_rng(731)
    epochs, receipts = [], []
    for _ in range(3):
        batches = []
        for k, lens in enumerate(lengths):
            ids = rng.permutation(len(lens))
            ids = ids[np.argsort(lens[ids]//48, kind='stable')]
            batches.extend((k, ids[j:j+24]) for j in range(0,len(ids),24))
        rng.shuffle(batches)
        epochs.append(batches)
        body = json.dumps([(k, ids.tolist()) for k, ids in batches], sort_keys=True)
        receipts.append(sha256(body.encode()).hexdigest())
    return epochs, receipts


def report(base):
    reference = 'pairs96' if base else 'paths100'
    source = lineage/reference/'schedule.json'
    target = parent_hash if base else control_hash
    assert digest(source) == target
    control = read(source)
    projected = Training()
    capacity, c = (projected.menu[k] for k in ('positions', 'constants'))
    left, right, grouping = [], [], []
    names = list(control['sources'])
    assert names[:len(projected.original)] == list(projected.original)
    for key in names:
        if key in projected.original:
            a, b = read_shapes(key, c, capacity, projected)
            mapped = key
        else:
            mapped = key.replace('mass38/paths100-', 'mass38/relation107-', 1)
            assert key in projected.native
            a = read_shapes(key, c, capacity)
            b = read_shapes(mapped, c, capacity)
        assert len(a[0]) == len(b[0]) == control['sources'][key]['rows']
        order = projected.lengths(mapped)
        assert np.array_equal(order, a[0])
        left.append(a)
        right.append(b)
        grouping.append(order)
    plans, hashes = group(grouping)
    trace = runs/'mass38'/f'wireVSS-mass38-{reference}-731.json'
    if trace.exists():
        assert hashes == read(trace)['params']['joint']['schedule']
    alternative, other = group([s[0] for s in right])
    return dict(control=target, overlay=overlay_digest, positions=capacity, constants=c,
                scope='Exact input table bytes and batch shapes. Attention cells describe work, not peak memory.',
                prior=stats(left, names, plans, c), matched=stats(right, names, plans, c),
                changedBuckets=stats(right, names, alternative, c), matchedHashes=hashes,
                changedHashes=other, matchedReceipt=digest(trace) if trace.exists() else None,
                implementation={name:digest(root/name) for name in (
                    'models/common/training/batches.py','models/common/training/policy.py',
                    'models/wireVSS/training/policy.py','tools/simulation/relation107/memory.py')})


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--base', action='store_true', help='Compare only the 122 frozen parent packs')
    print(json.dumps(report(parser.parse_args().base), indent=2))
