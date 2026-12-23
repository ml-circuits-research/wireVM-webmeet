"""Audit pinned hashes of training sources and existing numeric input types.
Reads the scheduled training records and fit metadata. Writes no files.
"""
import json
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[3]
lineage = root / 'tests/lineage/simulation'
counted = root.parent / 'sop-llm-dataset/datasets/diagram/counted-shapes-v1/verified/verified.jsonl'
vocabulary = json.loads((lineage / 'coverage/classes.json').read_bytes())
classes = vocabulary['classes']
constants = vocabulary['catalog']
node = next(i for i, entry in enumerate(constants) if entry['id'] == 'p.node')
assert 'vm.num' not in classes
marker = classes.index('frames.value-kind')
syntax = set()
sessions = set()
for line in counted.read_bytes().splitlines():
    for row in json.loads(line):
        assert row['split'] == 'train'
        sessions.add(row['session'])
        for text in (row['syntax'], json.dumps(row['syntax'], ensure_ascii=False)):
            syntax.add(sha256(text.encode()).hexdigest())
assert sessions == set(json.loads((root / 'models/splits.json').read_bytes())['countedShapes']['train'])


def seed(text):
    """The uint32 role/value representation in models/common/encoder.mjs."""
    h = 2166136261
    for value in text.encode():
        h = ((h ^ value) * 16777619) & 0xffffffff
    return h or 1


@lru_cache(maxsize=None)
def analyze(name, trace, rows):
    path = root / 'runs' / name
    meta = json.loads((path / 'input4.json').read_bytes())
    raw = (path / 'input4.jsonl').read_bytes()
    assert trace == sha256(raw).hexdigest() == meta['trace']
    assert rows == meta['rows']
    menu = meta['menu']
    assert menu['constants'] == len(constants)
    assert all(len(v) == len(classes) for op in menu['domain'] for v in op)
    op = menu['ops'].index('tool.draw-shape')
    named = menu['ops'].index('tool.draw-node')
    assert [classes[i] for i, active in enumerate(menu['domain'][named][0]) if active] == ['vm.value']
    stats = Counter(files=1, rows=rows)
    lines = raw.splitlines()
    assert len(lines) == rows
    for line in lines:
        row = json.loads(line)
        keys = [row.get('syntax'), row.get('input'), row.get('context', {}).get('syntax')]
        hashes = [key for key in keys if isinstance(key, str) and len(key) == 64]
        stats['withoutSyntaxHash'] += not hashes
        stats['countedSyntaxHits'] += bool(syntax.intersection(hashes))
        stats['countedIDs'] += b'count-data-' in line or b'count-transfer-' in line or b'counted-shapes-v1' in line
    with np.load(path / 'input4.npz') as pack:
        assert not pack['dev'].any()
        gold = pack['gold']
        active = pack['mask'] > 0 if 'mask' in pack else np.ones(len(gold), dtype=bool)
        lens, types, wire, sizes = (pack[k] for k in ('lens', 'types', 'wire', 'sizes'))
        assert len(lens) == rows and lens.sum() == len(wire)
        if not rows:
            assert not len(gold)
            stats['emptyPacks'] = 1
            return stats
        begin = np.cumsum(lens) - lens
        first = np.r_[True, gold[1:, 0] != gold[:-1, 0]]
        assert np.array_equal(gold[first, 0], np.arange(rows))
        stop = gold[first, 1]
        stats['steps'] = len(gold)
        stats['shapes'] = int(np.count_nonzero(active & (gold[:, 2] == op)))
        stats['named'] = int(np.count_nonzero(active & (gold[:, 2] == named)))
        defaults = (gold[:, 2] == op) & (gold[:, 3] == node)
        stats['p.node'] = int(np.count_nonzero(active & defaults))
        stats['maskedDefault'] = int(np.count_nonzero(~active & defaults))
        per_row = np.bincount(gold[defaults, 0], minlength=rows)
        stats['repeatedDefault'] = int(np.count_nonzero(per_row > 1))
        candidates = np.flatnonzero(types == marker)
        if len(candidates):
            # frames.value-kind has its linked value at slots 3–4, then the
            # kind atom at slots 5–6. Read the bound role and value together.
            atoms = pack['atoms']
            assert sizes.sum() == len(atoms) and (sizes[candidates] >= 7).all()
            start = np.cumsum(sizes) - sizes
            role = seed('r["frames.value-kind","kind","atom",0]')
            assert np.all(atoms[start[candidates]+5, 0] == role)
            numbers = candidates[atoms[start[candidates]+5, 1] == seed('vvm.num')]
            assert np.all(atoms[start[numbers], 1] == seed('vframes.value-kind'))
            assert np.all(atoms[start[numbers]+1, 1] == seed('vinput'))
            lookup = np.zeros(len(types), dtype=bool)
            lookup[numbers] = True
            locations = np.flatnonzero(lookup[wire])
            ids = np.searchsorted(begin, locations, side='right') - 1
            # Input4 emits base.markers before the transcript. Previous
            # exchanges carry channel.turn and syntax.*, never value-kind.
            # Count the current input from the end of the real world state.
            current = pack['memory']
            local = locations - begin[ids]
            present = ids[(local >= current[ids]) & (local < stop[ids])]
            assert len(present) == len(locations)
            stats['numericMarkers'] = len(present)
            stats['withNumericMarker'] = len(np.unique(present))
            stats['numericAndNamed'] = len(np.intersect1d(present, gold[active & (gold[:, 2] == named), 0]))
    return stats


def report(stage):
    raw = (lineage / stage / 'schedule.json').read_bytes()
    schedule = json.loads(raw)
    stats = Counter()
    for key, source in schedule['sources'].items():
        stats.update(analyze(key, source['trace'], source['rows']))
    assert stats['rows'] == schedule['rows']
    assert stats['shapes'] == schedule['operations']['tool.draw-shape']
    assert stats['named'] == schedule['operations']['tool.draw-node']
    return dict(schedule=sha256(raw).hexdigest(), **stats)


if __name__ == '__main__':
    for stage in ('order74', 'blend86', 'pairs96', 'position98'):
        print(json.dumps({stage: report(stage)}), flush=True)
