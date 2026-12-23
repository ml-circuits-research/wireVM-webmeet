"""Training-only audit of typed lookup results and the next selected pointers."""
from collections import Counter
from pathlib import Path
import sys

import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from roles103.registry import digest, dump, encode, graded, lineage, read, source, weights


def slot(ordinal):
    h = 2166136261
    for c in b'r' + encode(['draw.outcome', 'object', 'ref', ordinal]):
        h = ((h ^ c) * 16777619) & 0xffffffff
    return h or 1


def measure(a, m, active):
    y = a['gold']
    arrow, node, find = [m['ops'].index('tool.draw-' + s) for s in ('arrow','node','find')]
    assert m['slots'][arrow] == ['from','to']
    assert m['slots'][node] == ['name'] and m['slots'][find][0] == 'query'
    start = np.cumsum(a['lens']) - a['lens']
    first, second = slot(0), slot(1)
    c = Counter()

    def result(j):
        r = y[j,0]
        assert y[j,2] == find and y[j+1,0] == r
        value = None
        for symbol in a['wire'][start[r]+y[j,1]+1:start[r]+y[j+1,1]]:
            for address, code in a['edges'][a['offset'][symbol]:a['offset'][symbol+1]]:
                if code == second:
                    return None
                if code == first:
                    assert value is None
                    value = int(address)
        return value

    for i in np.flatnonzero(active & (y[:,2] == arrow)):
        r, _, _, left, right = y[i,:5]
        assert min(left,right) >= 0
        c['arrows'] += 1
        c['self'] += int(left == right)
        if i and y[i-1,0] == r and y[i-1,2] == find:
            c['afterFind'] += 1
            b = result(i-1)
            c['lastTo' if b == right else 'lastFrom' if b == left else 'lastOther'] += 1
            if i >= 2 and y[i-2,0] == r and y[i-2,2] == find:
                c['afterFindTwice'] += 1
                a1 = result(i-2)
                if None not in (a1,b):
                    c['twoSingleMatches'] += 1
                    c['twoSame' if a1 == b else 'sameOrder' if (a1,b) == (left,right)
                      else 'reverseOrder' if (a1,b) == (right,left) else 'otherOrder'] += 1
    for i in np.flatnonzero(active & (y[:,2] == node)):
        c['nodes'] += 1
        if i and y[i-1,0] == y[i,0] and y[i-1,2] == node:
            c['nodeNode'] += 1
            c['nodeNodeSame'] += int(y[i-1,3] == y[i,3])
        if i+1 < len(y) and y[i+1,0] == y[i,0] and y[i+1,2] == find:
            c['nodeFind'] += 1
            c['nodeFindSame'] += int(y[i+1,3] == y[i,3])
    return c


def census(name):
    schedule = lineage / name / 'schedule.json'
    specs = read(schedule)
    totals, groups, packs = Counter(), {}, {}
    for key, entry in specs['sources'].items():
        a,menu,proof = source(key,entry)
        active, _ = graded(a,weights(key,entry))
        c = measure(a,menu,active)
        packs[key] = dict(sha256=proof['packed'],rows=entry['rows'],counts=c)
        group = key.rsplit('-',1)[0] if entry.get('zone') == 'paths100' else 'base'
        groups.setdefault(group,Counter()).update(c)
        totals.update(c)
    assert totals['arrows'] == specs['operations']['tool.draw-arrow']
    return dict(study=name, schedule=digest(schedule),script=digest(__file__),
                scope='Training only, positive-mass graded decisions, unweighted counts',
                totals=totals,groups=groups,packs=packs)


if __name__ == '__main__':
    name, destination = sys.argv[1:]
    assert name in ('pairs96','paths100')
    doc = census(name)
    print(dump(destination,doc), doc['totals'])
