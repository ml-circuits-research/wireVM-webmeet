"""Insert optional vm.num addresses in the existing linked input4 representation.

Each inserted wire sits immediately before the first decision. Linked symbols
use address namespaces, so only graph endpoints and subsequent gold addresses
move. No policy, label selection, or text processing occurs here.
"""
from base64 import b64decode
from collections import Counter

import numpy as np

def seed(text):
    """The uint32 role/value representation in models/common/encoder.mjs."""
    h = 2166136261
    for value in text.encode():
        h = ((h ^ value) * 16777619) & 0xffffffff
    return h or 1


role = seed('r["vm.num","of","ref",0]')
live_role = seed('r["profile.live-source","syntax","ref",0]')


def boundaries(a):
    begin = np.cumsum(a['lens']) - a['lens']
    changes = np.flatnonzero(np.diff(a['gold'][:, 0])) + 1
    steps = np.r_[0, changes, len(a['gold'])] if len(begin) else np.array([0])
    assert len(begin) + 1 == len(steps)
    assert np.array_equal(a['gold'][steps[:-1], 0], np.arange(len(begin)))
    return begin, steps


def refs(a, symbol):
    return a['edges'][a['offset'][symbol]:a['offset'][symbol + 1]]


def align(a, projections, menu, traces):
    """Use the original live syntax links. Check the exact slot and atom IDs."""
    begin, steps = boundaries(a)
    c, classes = menu['constants'], menu['classes']
    atoms, types = a['atoms'], a['types']
    assert len(projections) == len(begin) == len(traces) and not a['dev'].any()
    pos = np.cumsum(a['sizes']) - a['sizes']
    live = classes.index('profile.live-source')
    value = classes.index('vm.value')
    hits, counts, roles = [], Counter(), Counter()
    for i, (n, choices) in enumerate(projections):
        first = int(a['gold'][steps[i], 1])
        w = a['wire'][begin[i]:begin[i]+first]
        assert first >= n > 0 and types[w[-1]] == live, (i, first, n)
        assert types[w[-n]] == live and (first == n or types[w[-n-1]] != live), (i, first, n)
        if not choices:
            continue
        assert len({q['id'] for q in choices}) == len(choices)
        assert int(a['lens'][i]) + len(choices) <= menu['positions'], ('position overflow', i)
        line = traces[i]
        for q in choices:
            wire = w[first-n+q['owner']]
            targets = refs(a, wire)
            assert targets.shape == (1, 2) and targets[0, 1] == live_role
            address = int(targets[0, 0])
            assert c <= address < c+first-n
            sid = w[address-c]
            assert atoms[pos[sid], 1] == seed('vsyntax.nominal')
            offset = 3 + 2*q['slot']
            assert offset < a['sizes'][sid]
            assert atoms[pos[sid]+offset].tolist() == [q['slotRole'], q['slotValue']], (i, q)
            q['address'] = address
            counts[q['source']] += 1
            # A negative control retains its existing label, even if an
            # optional number is grounded in the exact same nominal.
            uses = []
            for j in range(steps[i], steps[i+1]-1):
                if 'mask' in a and not a['mask'][j]:
                    continue
                goal = a['gold'][j]
                op = goal[2]
                for parameter, p in zip(menu['slots'][op], goal[3:]):
                    if p < c or p >= c+first or types[w[p-c]] != value:
                        continue
                    v = w[p-c]
                    edges = refs(a, v)
                    if len(edges) != 1:
                        continue
                    source = int(edges[0, 0])
                    if source != address:
                        if not c <= source < c+first:
                            continue
                        via = w[source-c]
                        if atoms[pos[via], 1] != seed('vvm.evidence'):
                            continue
                        if not any(int(e[0]) == address for e in refs(a, via)):
                            continue
                    kind = 'exact' if atoms[pos[v]+3, 1] == q['slotValue'] else 'sameNominal'
                    uses.append([int(j-steps[i]), menu['ops'][op], parameter, kind])
                    roles['/'.join((q['source'], menu['ops'][op], parameter, kind))] += 1
            if not uses:
                roles[q['source']+'/noValueLink'] += 1
            q['controls'] = uses
        hits.append(dict(row=i, first=first, syntax=line.get('input', line.get('syntax')),
                         id=line.get('id'), parent=line.get('parent'), choices=choices))
    return hits, counts, roles


def materialize(a, rows, menu, symbols):
    """Return a new in-memory pack. The original arrays remain untouched."""
    if not rows:
        return a
    start, steps = boundaries(a)
    c = menu['constants']
    kind = menu['classes'].index('vm.num')
    old_n = len(a['types'])
    assert np.max(a['types']) < kind
    lens, gold = a['lens'].copy(), a['gold'].copy()
    wire = np.empty(len(a['wire']) + sum(len(r['choices']) for r in rows), dtype=a['wire'].dtype)
    original = a['wire']
    positions = np.cumsum(a['sizes']) - a['sizes']
    # Only new number symbols and output symbols with moved links need new
    # dictionary entries. Store one vector per distinct symbol in the pack.
    keys, columns = {}, {k: [] for k in ('types', 'sizes', 'edges', 'terms', 'vectors', 'atoms') if k in a}
    lengths = []

    def append(key, edges, source=None, number=None):
        if key in keys:
            return keys[key]
        code = old_n + len(keys)
        keys[key] = code
        lengths.append(len(edges))
        columns['edges'].append(edges)
        if source is None:
            data = symbols[str(number)]
            features = np.asarray(data['features'], np.uint32)
            assert features.shape == (7, 3) and features[5, 0] == role
            assert features[0, 1] == seed('vvm.num') and features[3, 1] == seed('v'+str(number))
            columns['types'].append(kind)
            columns['sizes'].append(len(features))
            columns['terms'].append(features[:, 2])
            if 'atoms' in columns:
                columns['atoms'].append(features[:, :2])
            if 'vectors' in columns:
                columns['vectors'].append(np.frombuffer(b64decode(data['vector'], validate=True), np.int8))
        else:
            sl = slice(positions[source], positions[source]+a['sizes'][source])
            for field in ('types', 'sizes', 'vectors'):
                if field in columns:
                    columns[field].append(a[field][source])
            for field in ('terms', 'atoms'):
                if field in columns:
                    columns[field].append(a[field][sl])
        return code

    cursor = delta = 0
    last = -1
    for row in rows:
        i, first, choices = row['row'], row['first'], row['choices']
        assert i > last and choices and first == gold[steps[i], 1]
        last = i
        n, boundary = len(choices), c + first
        at = int(start[i]) + first
        wire[cursor+delta:at+delta] = original[cursor:at]
        for j, p in enumerate(choices):
            ptr, number = p['address'], p['quantity']
            assert c <= ptr < boundary and number > 0
            wire[at+delta+j] = append(('num', number, ptr), [[ptr, role]], number=number)
        delta += n
        end = int(start[i]+lens[i])
        wire[at+delta:end+delta] = original[at:end]
        for j in range(at, end):
            code = original[j]
            if a['offset'][code] == a['offset'][code+1]:
                continue
            old = refs(a, code)
            move = old[:, 0] >= boundary
            if move.any():
                shifted = old.copy()
                shifted[move, 0] += n
                key = (int(code), n, move.tobytes())
                wire[j+delta] = append(key, shifted, source=code)
        cursor = end
        lens[i] += n
        local = gold[steps[i]:steps[i+1]]
        local[:, 1] += n
        args = local[:, 3:]
        args[args >= boundary] += n
        assert (args < local[:, 1, None]+c).all()
    wire[cursor+delta:] = original[cursor:]
    assert len(wire) == lens.sum() and lens.max() <= menu['positions']
    assert np.array_equal(gold[:, [0, 2]], a['gold'][:, [0, 2]])
    out = {**a, 'lens': lens, 'gold': gold, 'wire': wire}
    for key, extra in columns.items():
        values = np.concatenate(extra, axis=0) if key in ('edges', 'terms', 'atoms') else np.asarray(extra)
        out[key] = np.concatenate([a[key], values.astype(a[key].dtype, copy=False)], axis=0)
    out['offset'] = np.append(a['offset'], a['offset'][-1]+np.cumsum(lengths)).astype(a['offset'].dtype)
    assert out['offset'][-1] == len(out['edges'])
    assert len(out['types']) == len(out['sizes']) == len(out['offset'])-1
    assert len(out['terms']) == out['sizes'].sum()
    return out
