"""Typed pointer transport. All indices are local to one existing decision."""
from collections import Counter
import numpy as np

# columns = slot, bare address, full address, flags
GOLD, SHARED, COMPLETE = 1, 2, 4


def slot_rows(slot, info, addresses, labels):
    bare, full = addresses
    teacher, target = labels
    pairs = info['pairs']
    left = [a for a, _ in pairs] + info['bareOnly']
    right = [a for _, a in pairs] + info['fullOnly']
    assert sorted(left) == sorted(bare) and sorted(right) == sorted(full), 'Legal domain changed'
    assert len(left) == len(set(left)) and len(right) == len(set(right))
    assert all(bare[i] == full[j] for i, j in pairs), 'Cross-type address'
    gold = info['gold']
    assert not info['reason'] and 0 <= gold < len(pairs)
    assert tuple(pairs[gold]) == (teacher, target), 'Mismatched supervised pointer'
    assert info['complete'] == (not info['bareOnly'])
    shared = {(s['bare'], s['full']) for s in info['shared']}
    assert len(shared) == len(info['shared']) and (teacher, target) not in shared
    assert shared <= set(map(tuple, pairs))
    assert all(x['body'] and x['outside'] for x in info['shared'])
    flag = COMPLETE if info['complete'] else 0
    rows = [(slot, i, j, flag | (GOLD if n == gold else 0) | (SHARED if (i, j) in shared else 0))
            for n, (i, j) in enumerate(pairs)]
    rows.extend((slot, i, -1, flag) for i in info['bareOnly'])
    rows.extend((slot, -1, j, flag) for j in info['fullOnly'])
    return rows


class Domain:
    """Reconstruct the actual legal set from the packed tensors, without a model."""

    def __init__(self, path, menu, steps, offsets):
        self.steps, self.offsets = steps, offsets
        self.menu = menu
        self.domain = np.asarray(menu['domain'], dtype=bool)
        self.constants = menu['constants']
        assert 'currentSlots' not in menu
        with np.load(path/'input4.npz', allow_pickle=False) as data:
            self.lengths = data['lens']
            self.starts = np.r_[0, self.lengths.cumsum()]
            self.memory = data['memory']
            types = data['types']
            self.catalog = types[1:self.constants+1]
            self.dynamic = types[data['wire']]
            assert len(self.dynamic) == self.starts[-1]
            assert len(self.memory) == len(self.lengths) == len(offsets)-1

    def row(self, i):
        assert 0 <= i < len(self.lengths)
        start, stop = self.starts[i:i+2]
        return np.r_[self.catalog, self.dynamic[start:stop]]

    def block(self, i):
        return self.steps[self.offsets[i]:self.offsets[i+1]]

    def legal(self, kinds, row, slot):
        _, limit, code = row[:3]
        stop = self.constants + limit
        assert self.constants <= stop < len(kinds) and kinds[stop] == 0, 'Bad choose position'
        eligible = np.flatnonzero(self.domain[code, slot, kinds[:stop]])
        return dict(zip(eligible.tolist(), kinds[eligible].tolist(), strict=True))


def transport(full, bare, matched, original_count, negative):
    # Keep a row entry for EVERY original, including unchanged control rows.
    teacher = np.full(original_count, -1, np.int32)
    assert len(negative) == original_count == len(full.lengths) and len(bare.lengths) == len(matched)
    assert np.array_equal(bare.catalog, full.catalog)
    addresses, starts = [], [0]
    counts = Counter()
    for t, item in enumerate(matched):
        meta = item['meta']
        i = meta['index']
        assert 0 <= i < original_count and teacher[i] == -1 and negative[i] == (meta['kind'] == 'remark')
        teacher[i] = t
        assert full.memory[i] == bare.memory[t]
        f, b = full.row(i), bare.row(t)
        n = full.constants + full.memory[i]
        assert np.array_equal(f[:n], b[:n])
        whole, short = full.block(i), bare.block(t)
        assert np.array_equal(whole[:, 2], short[:, 2]) and whole[-1, 2] == 0
        assert np.array_equal(whole[:, 1]-whole[0, 1], short[:, 1]-short[0, 1])
        if negative[i]:
            assert [full.menu['ops'][op] for op in whole[:, 2]] == ['tool.dialog-reply', None]
        for left, right, decision in zip(short, whole, item['decisions'], strict=True):
            assert left[0] == t and right[0] == i and left[2] == decision['op'] == right[2]
            slots = decision['slots']
            assert len(slots) == len(full.menu['slots'][left[2]])
            for j, info in enumerate(slots):
                actual = (bare.legal(b, left, j), full.legal(f, right, j))
                chunk = slot_rows(j, info, actual, (left[3+j], right[3+j]))
                addresses.extend(chunk)
                counts.update(slots=1, complete=int(info['complete']), shared=len(info['shared']),
                              bareOnly=len(info['bareOnly']), fullOnly=len(info['fullOnly']),
                              pairs=len(info['pairs']))
            starts.append(len(addresses))
        counts.update(paired=1, decisions=len(whole), negative=int(negative[i]))
    assert len(starts) == len(bare.steps)+1
    counts.update(original=original_count, unpaired=original_count-len(matched),
                  negativeOriginal=sum(map(int, negative)), positive=len(matched)-counts['negative'])
    arrays = dict(teacher=teacher, negative=np.asarray(negative, bool),
                  actions=np.diff(full.offsets).astype(np.int32), starts=np.array(starts, np.int64),
                  addresses=np.asarray(addresses, np.int32).reshape(-1, 4))
    return arrays, counts
