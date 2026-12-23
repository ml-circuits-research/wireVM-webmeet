"""Loss-ready training indices, with CPU verification against original physical prefixes."""
from collections import Counter, defaultdict

import numpy as np

from bindings141.labels import remaining


def observe(stats, record):
    """Count address identifiability separately from provenance and interval losses."""
    rows, edges = stats['rows'], stats['arrows']
    n = len(record['edges'])
    known = sum(item['pair'] is not None for item in record['edges'])
    rows['physical'] += 1
    rows['ordered'] += int(record['length'] > 0)
    rows['otherInsertions'] += bool(record['otherEdges'])
    rows['withArrow'] += bool(n)
    rows['withScorableArrow'] += bool(known)
    rows['allScorable'] += n > 0 and n == known
    rows['mixed'] += 0 < known < n
    rows['allUnscorable'] += n > 0 and not known
    stats['arrowsPerRow'][str(n)] += 1
    for _, reason, _, _ in record['rejected']:
        stats['rejectedEvidence'][reason] += 1
    seen = set()
    intervals = dict(record['spans'])
    for item in record['edges']:
        edges['physical'] += 1
        index = item['decision']-record['offset']
        edges['operationMask'] += record['opmask'][index]
        edges['active'] += record['active'][index]
        stats['address'][item['address']] += 1
        stats['status'][item['status']] += 1
        stats['losses'].update(item['losses'])
        stats['alternatives'][str(len(item['alternatives']))] += 1
        stats['primary'][item['losses'][0] if item['losses'] else 'scorable'] += 1
        if item['pair'] is None:
            edges['unscorable'] += 1
            continue
        edges['scorable'] += 1
        first, second = item['pair']
        edges['repeatedPair'] += (first, second) in seen
        seen.add((first, second))
        left, right = intervals[first], intervals[second]
        edges['multipleMentions'] += len(left) > 1 or len(right) > 1
        edges['oneOccurrencePair'] += len(left) == len(right) == 1
        # Keep every interval. Do not decide which mention names the arrow.
        orientation = set()
        for a, b in left:
            for c, d in right:
                orientation.add('forward' if b <= c else 'reverse' if d <= a else 'overlap')
        stats['possibleMentionOrders']['+'.join(sorted(orientation))] += 1
        owners, order = [], []
        for role, choices in zip(('from', 'to'), item['evidence'], strict=True):
            (address, source), = choices
            tags = {name for name, _ in source}
            tag = '+'.join(sorted(tags))
            stats['endpointSources'][role+'/'+tag] += 1
            owners.append(tag)
            order.append([d for name, d in source if name == 'lookup'])
        stats['sources']['/'.join(owners)] += 1
        if all(order):
            stats['lastLookupOrder']['forward' if order[0][-1] < order[1][-1] else 'reverse'] += 1
        else:
            stats['lastLookupOrder']['incomplete'] += 1


def build(records, proof=None):
    """Row CSR for initial targets and prefix CSR for the unexecuted subset.

    Separate proof records are written only for rows that contain drawn edges
    or other edge insertions. All physical rows appear in steps and initial_ptr.
    """
    stats = defaultdict(Counter)
    steps, offsets, initial_ptr = [0], [0], [0]
    markers, active, opmask, lengths = [], [], [], []
    pairs, drawn, unknown, other, safe, initial = [], [], [], [], [], []
    for i, r in enumerate(records):
        assert i == r['row'] and r['offset'] == steps[-1]
        observe(stats, r)
        if proof is not None and (r['edges'] or r['otherEdges']):
            proof(r)
        lengths.append(r['length'])
        markers.extend(r['markers'])
        active.extend(r['active'])
        opmask.extend(r['opmask'])
        steps.append(len(markers))
        initial.extend([*item['pair'], item['decision']] for item in r['edges'] if item['pair'] is not None)
        initial_ptr.append(len(initial))
        for decision in range(steps[-2], steps[-1]):
            target = remaining(r, decision)
            pairs.extend(target['pairs'])
            drawn.extend(target['drawn'])
            offsets.append(len(pairs))
            unknown.append(target['unknown'])
            other.append(target['other'])
            safe.append(target['safe_negative'])
    a = {k:np.asarray(v, dtype='<i4') for k, v in dict(
        steps=steps, markers=markers, offsets=offsets, drawn=drawn, unknown=unknown, other=other,
        initial_ptr=initial_ptr, length=lengths).items()}
    a.update(pairs=np.asarray(pairs, dtype='<i4').reshape((-1, 2)),
             initial=np.asarray(initial, dtype='<i4').reshape((-1, 3)),
             active=np.asarray(active, dtype='u1'), opmask=np.asarray(opmask, dtype='u1'),
             safe_negative=np.asarray(safe, dtype='u1'))
    valid, missing, unrelated = np.diff(a['offsets']) > 0, a['unknown'] > 0, a['other'] > 0
    safe = a['safe_negative'] > 0
    stats['prefixes'].update(
        physical=len(markers), active=sum(active), operationMask=sum(opmask),
        scorablePairs=len(pairs), unscorableArrows=sum(unknown),
        withPositive=int(valid.sum()), withUnknown=int(missing.sum()), withBoth=int((valid & missing).sum()),
        withUnknownOnly=int((~valid & missing).sum()), otherInsertions=int(unrelated.sum()),
        safeForNegatives=int(safe.sum()), safeEmpty=int((safe & ~valid).sum()))
    return a, {key:dict(value) for key, value in stats.items()}


def verify(a, gold, constants, arrow, active=None, opmask=None):
    """Reconstruct each suffix independently from the original gold action offsets."""
    rows, decisions = len(a['length']), len(gold)
    for name, end, size in (('steps', decisions, rows), ('offsets', len(a['pairs']), decisions),
                            ('initial_ptr', len(a['initial']), rows)):
        v = a[name]
        assert v.shape == (size+1,) and v[0] == 0 and v[-1] == end
        assert np.all(np.diff(v) >= int(name == 'steps'))
    for name in ('markers', 'active', 'opmask', 'unknown', 'other', 'safe_negative'):
        assert a[name].shape == (decisions,) and np.all(a[name] >= 0)
    for name in ('active', 'opmask', 'safe_negative'):
        assert np.all(a[name] <= 1)
    if active is not None:
        assert np.array_equal(a['active'], active)
    if opmask is not None:
        assert np.array_equal(a['opmask'], opmask)
    lengths = np.diff(a['steps'])
    index = np.repeat(np.arange(rows), lengths)
    assert np.array_equal(index, gold[:, 0])
    assert np.array_equal(a['markers'], gold[:, 1])
    assert np.array_equal(np.flatnonzero(gold[:, 2] == 0), a['steps'][1:]-1)
    assert a['pairs'].shape == (len(a['drawn']), 2) and a['initial'].shape[1:] == (3,)
    end = np.repeat(a['steps'][1:], lengths)

    def suffix(mask):
        x = np.r_[0, np.cumsum(mask)]
        return x[end] - x[:-1]

    count = np.diff(a['offsets'])
    assert np.array_equal(count+a['unknown'], suffix(gold[:, 2] == arrow))
    assert np.array_equal(count[a['steps'][:-1]], np.diff(a['initial_ptr']))
    born = a['initial'][:, 2]
    assert np.all((born >= 0) & (born < decisions))
    assert np.all(np.diff(born) > 0)
    assert np.array_equal(index[born], np.repeat(np.arange(rows), np.diff(a['initial_ptr'])))
    assert np.all(gold[born, 2] == arrow) and a['active'][born].all() and a['opmask'][born].all()
    assert np.array_equal(count, suffix(np.bincount(born, minlength=decisions)))
    # Each compact row must give exactly the same (address, address, drawn)
    # triples as every prefix, including the initial, arrow and STOP positions.
    d = np.repeat(np.arange(decisions), count)
    pos = np.arange(len(d)) - a['offsets'][d]
    pick = a['initial_ptr'][index[d]+1] - count[d] + pos
    assert np.array_equal(a['initial'][pick, :2], a['pairs'])
    assert np.array_equal(a['initial'][pick, 2], a['drawn'])
    assert np.all(a['drawn'] >= d)
    assert np.all(a['pairs'][:, 0] != a['pairs'][:, 1])
    assert np.all(a['pairs'] >= constants)
    upper = constants + a['markers'][a['steps'][index[d]]]
    assert np.all(a['pairs'] < upper[:, None])
    # Unmapped or masked suggestions must never act as implicit negatives.
    expected = ((a['active'] > 0) & (a['length'][index] > 0) & (suffix(a['opmask'] == 0) == 0)
                & (a['unknown'] == 0) & (a['other'] == 0))
    assert np.array_equal(a['safe_negative'], expected)
