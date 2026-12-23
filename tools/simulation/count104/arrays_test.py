"""Read-only regression on the archived numerical alternatives in contrasts96."""
from collections import Counter
from pathlib import Path
import sys

import numpy as np

if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from count104.collect import blend, digest, runs
from count104.pack import numeric_edges
from quantity100.adapter import Training
from quantity100.patch import boundaries, seed


def check(projection, shard):
    name = f'contrasts96-{shard}'
    key = 'mass38/' + name
    src = runs / name / 'scene.jsonl'
    assert digest(src) == projection.original[key]['accepted']
    readings = {r['id']: r['sourceOrder'] for r in blend.lines(src) if r['split'] == 'train'}
    archive = projection.overlay
    a = archive.arrays(key, verify=True)
    pos = np.cumsum(a['sizes']) - a['sizes']
    start, steps = boundaries(a)
    live = projection.classes.index('profile.live-source')
    c = projection.menu['constants']
    tally = Counter()
    for entry in archive.records(key):
        i = entry['row']
        physical = entry['choices']
        first = int(a['gold'][steps[i], 1])
        stop = entry['first']
        assert first == stop + len(physical)
        w = a['wire'][start[i]:start[i]+stop]
        n = 0
        while n < len(w) and a['types'][w[-1-n]] == live:
            n += 1
        options = []
        for j, q in enumerate(physical):
            links = [s for s in readings[entry['id']] if q['nominal'] in ('u0.'+t for t in s['wires'])]
            values = [s['value'] for s in links if seed('v'+s['value']) == q['slotValue']]
            if values:
                text, = values
                tally['standalone'] += 1
            else:
                compound, = links
                assert compound['literal'] == 'compound' and q['source'] == 'digit'
                text = str(q['quantity'])
                assert seed('v'+text) == q['slotValue']
                tally['compound'] += 1
            proof = {k:v for k, v in q.items() if k not in ('owner','slotRole','slotValue','address','controls')}
            options.append(dict(pointer=q['id'], address=c+stop+j, text=text, proof=proof))
        inputs = (a, start[i], first, pos, dict(numbers=options), (n, physical), projection.header, archive.symbols)
        numeric_edges(*inputs)
        tally.update(rows=1, options=len(options))
        # Damage one synthetic receipt address in isolation. The original
        # archive, its array symbols and all supervision remain untouched.
        options[0]['address'] += 1
        try:
            numeric_edges(*inputs)
        except AssertionError:
            tally['rejected'] += 1
        else:
            raise AssertionError('A shifted pointer was accepted')
    assert tally['standalone'] + tally['compound'] == tally['options']
    assert tally['rows'] == tally['rejected']
    return tally


if __name__ == '__main__':
    reference = Training()
    totals = Counter()
    for index in range(5):
        result = check(reference, index)
        print(index, result)
        totals.update(result)
    print('Total', totals)
