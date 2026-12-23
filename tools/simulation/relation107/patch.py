"""Insert typed name aliases, moving references to old decisions and outputs.

The linked representation stores an address namespace in the vector and a
physical target in the graph. Alias vectors are identical. Their edges differ.
"""
from base64 import b64decode
import numpy as np
from quantity100.patch import boundaries, seed

role = seed('r["vm.new-end","name","ref",0]')
source_role = seed('r["vm.value","source","ref",0]')


def gather(starts, counts):
    """Offsets of a sequence of slices, retaining repetitions."""
    return np.repeat(starts - (counts.cumsum() - counts), counts) + np.arange(counts.sum())


def align(a, projections, menu, key):
    """Bind the exact value, source link and address in the frozen pack."""
    start, steps = boundaries(a)
    c = menu['constants']
    kind, live = [menu['classes'].index(k) for k in ('vm.value', 'profile.live-source')]
    pos = a['sizes'].cumsum()-a['sizes']
    first = a['gold'][steps[:-1], 1]
    assert len(start) == len(projections) and not a['dev'].any()
    lengths = np.zeros(len(start), dtype='i4')
    chosen, local, source, literal = [], [], [], []
    for i, projection in enumerate(projections):
        if projection is None:
            continue
        size, n, values = projection
        origin = int(first[i]) - size - n
        assert n > 0 and origin >= a['memory'][i], (key, i)
        end = start[i]+first[i]
        assert a['types'][a['wire'][end-n]] == live and a['types'][a['wire'][end-1]] == live, (key, i)
        for offset, identity, parent, accept in values:
            local.append(int(start[i])+origin+offset)
            source.append(c+origin+parent)
            literal.append(identity)
            if accept:
                lengths[i] += 1
                chosen.append(c+origin+offset)
    symbols = a['wire'][np.asarray(local, dtype=np.int64)]
    assert np.all(a['types'][symbols] == kind), (key, 'type', np.flatnonzero(a['types'][symbols] != kind)[:3])
    assert np.all(a['sizes'][symbols] == 7)
    actual = a['atoms'][pos[symbols]+3, 1]
    assert np.array_equal(actual, literal), (key, 'literal', np.flatnonzero(actual != literal)[:3])
    cuts = a['offset'][symbols]
    assert np.all(a['offset'][symbols+1]-cuts == 1)
    edges = a['edges'][cuts]
    assert np.all(edges[:, 1] == source_role)
    assert np.array_equal(edges[:, 0], source), (key, 'source', np.flatnonzero(edges[:, 0] != source)[:3])
    assert np.all(a['lens'] + lengths <= menu['positions'])
    return lengths, np.asarray(chosen, dtype='i4'), len(literal)


def materialize(a, lengths, names, header, verify=False):
    """Return fresh arrays, keeping the original symbol dictionary as prefix."""
    menu, symbol = header['menu'], header['symbol']
    c = menu['constants']
    alias = menu['classes'].index('vm.new-end')
    assert alias > a['types'].max() and header['role'] == role
    start, steps = boundaries(a)
    assert len(lengths) == len(start) and len(names) == lengths.sum() and (lengths >= 0).all()
    if not len(names):
        return a
    features = np.asarray(symbol['features'], dtype=np.uint32)
    assert features.shape == (5, 3) and features[3, 0] == role and features[0, 1] == seed('vvm.new-end')
    first = a['gold'][steps[:-1], 1]
    split = first + c
    places = lengths.cumsum() - lengths
    inserts = gather(start+places+first, lengths)
    anchor = a['wire'][np.repeat(start, lengths)+names-c]
    assert np.all((names >= c) & (names < np.repeat(split, lengths)))
    assert np.all(a['types'][anchor] == menu['classes'].index('vm.value'))
    old, orig = len(a['types']), a['wire']
    # Affected links can appear only in the executed prefix following the
    # inserted addresses. Reuse unchanged dictionary entries exactly.
    post = a['lens'] - first
    offsets = gather(start+first, post)
    src = orig[offsets]
    row = np.repeat(np.arange(len(post)), post)
    maximum = np.full(old, -1, dtype=np.int64)
    np.maximum.at(maximum, np.repeat(np.arange(old), np.diff(a['offset']).astype('i8')), a['edges'][:, 0])
    moved = (maximum[src] >= split[row]) & (lengths[row] > 0)
    triples = np.stack((src[moved], split[row[moved]], lengths[row[moved]]), axis=1)
    combos, index = np.unique(triples, axis=0, return_inverse=True)
    copied, boundary, delta = combos.T
    addresses, maps = np.unique(names, return_inverse=True)
    n = len(addresses)
    wire = np.empty(len(orig)+len(names), dtype=orig.dtype)
    mask = np.ones(len(wire), dtype=bool)
    mask[inserts] = False
    wire[mask] = orig
    wire[inserts] = old+maps.ravel()
    adjusted = offsets[moved] + (places+lengths)[row[moved]]
    wire[adjusted] = old+n+index.ravel()
    lens = (a['lens']+lengths).astype(a['lens'].dtype)
    assert len(wire) == lens.sum() and lens.max() <= menu['positions']
    sizes = a['sizes'][copied].astype('i8')
    begin = a['sizes'].cumsum()-a['sizes']
    components = gather(begin[copied], sizes)
    refcounts = np.diff(a['offset'])[copied].astype('i8')
    references = gather(a['offset'][copied], refcounts)
    edges = a['edges'][references].copy()
    shift = np.repeat(delta, refcounts)
    cuts = np.repeat(boundary, refcounts)
    edges[:, 0] += np.where(edges[:, 0] >= cuts, shift, 0).astype(edges.dtype)
    gold = a['gold'].copy()
    at = gold[:, 0]
    gold[:, 1] += lengths[at]
    args = gold[:, 3:]
    args += np.where(args >= split[at, None], lengths[at, None], 0)
    assert (args < c + gold[:, 1, None]).all()
    out = {**a, 'gold': gold, 'wire': wire, 'lens': lens}

    def append(key, head, extra):
        out[key] = np.concatenate((a[key], head, extra), axis=0).astype(a[key].dtype, copy=False)

    append('edges', np.column_stack((addresses, np.full(n, role))), edges)
    append('offset', len(a['edges']) + np.arange(1, n+1), len(a['edges']) + n + refcounts.cumsum())
    append('types', np.full(n, alias), a['types'][copied])
    append('sizes', np.full(n, len(features)), sizes)
    append('terms', np.tile(features[:, 2], n), a['terms'][components])
    if 'atoms' in a:
        append('atoms', np.tile(features[:, :2], (n, 1)), a['atoms'][components])
    if 'vectors' in a:
        vector = np.frombuffer(b64decode(symbol['vector'], validate=True), np.int8)
        assert vector.shape == (menu['dim'],)
        append('vectors', np.tile(vector, (n, 1)), a['vectors'][copied])
    assert out['offset'][-1] == len(out['edges'])
    assert len(out['terms']) == out['sizes'].sum()
    assert len(out['types']) == len(out['offset'])-1
    if verify:
        verify_arrays(a, out, lengths, names, menu, copied)
    return out


def verify_arrays(a, out, lengths, names, menu, copied):
    """Reverse the insertion and index shifts for every wire and decision."""
    start, steps = boundaries(a)
    now, steps2 = boundaries(out)
    assert np.array_equal(steps, steps2) and np.array_equal(out['lens'], a['lens']+lengths)
    for k in ('mask', 'memory', 'dev'):
        if k in a:
            assert np.array_equal(out[k], a[k])
    c, old, n = menu['constants'], len(a['types']), len(np.unique(names))
    first = a['gold'][steps[:-1], 1]
    gold = out['gold'].copy()
    off = lengths[gold[:, 0]]
    gold[:, 1] -= off
    args = gold[:, 3:]
    split = c + first[gold[:, 0], None]
    assert np.all((args < split) | (args >= split+off[:, None]))
    args -= (args >= split)*off[:, None]
    assert np.array_equal(gold, a['gold'])
    current = np.repeat(np.arange(len(now)), out['lens'])
    position = np.arange(len(out['wire']))-now[current]
    created = (position >= first[current]) & (position < (first+lengths)[current])
    aliases = out['wire'][created]
    assert (out['types'][aliases] == menu['classes'].index('vm.new-end')).all()
    assert (np.diff(out['offset'])[aliases] == 1).all()
    assert np.array_equal(out['edges'][out['offset'][aliases]], np.column_stack((names, np.full(len(names), role))))
    later = out['wire'][~created]
    assert not np.any((old <= later) & (later < old+n))
    restore = np.concatenate((np.arange(old), np.full(n, -1), copied))
    assert np.array_equal(restore[later], a['wire'])
    for k in ('types', 'sizes', 'vectors'):
        if k in a:
            assert np.array_equal(out[k][old+n:], a[k][copied])
    pos = a['sizes'].cumsum()-a['sizes']
    indices = gather(pos[copied], a['sizes'][copied].astype('i8'))
    for k in ('atoms', 'terms'):
        if k in a:
            assert np.array_equal(out[k][out['sizes'][:old+n].sum():], a[k][indices])
    counts = np.diff(out['offset'])[later].astype('i8')
    assert np.array_equal(counts, np.diff(a['offset'])[a['wire']])
    after = out['edges'][gather(out['offset'][later], counts)].copy()
    owner = np.repeat(current[~created], counts)
    cutoff = c + first[owner]
    assert np.all((after[:, 0] < cutoff) | (after[:, 0] >= cutoff+lengths[owner]))
    after[:, 0] -= ((after[:, 0] >= cutoff)*lengths[owner]).astype(after.dtype)
    assert np.array_equal(after, a['edges'][gather(a['offset'][a['wire']], counts)])
