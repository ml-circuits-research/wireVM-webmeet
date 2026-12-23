"""Add graph links for equal SOP values, with no additional pointers or outputs."""
from collections import defaultdict
from functools import lru_cache
from pathlib import Path
import sys

import numpy as np
if not __package__:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from quantity100.patch import boundaries, seed

VIEW = seed('vdraw.view')
LITERAL = seed('vvm.value')
EVIDENCE = seed('vvm.evidence')
VALUE = seed('rvalue')
INPUT = seed('vinput')
STATE = seed('vstate')
SYNTAX = {seed('vsyntax.'+kind) for kind in ('nominal','clause','relation','coordination')}
VERSION = 'match110.draw.view.v1'


def code(role, group):
    # Ordinary SOP role IDs are uint32. These auxiliary codes occupy their
    # own safe-integer namespace. The low bit distinguishes a source group.
    return 2**32 + 2*int(role) + int(group)


def sequences(a, c):
    """One list of extra session-local edges per unmodified first request.

    Read initial visible symbols and their references only. A later tool
    return with the same value cannot add a link or rewrite earlier choices.
    """
    starts, stops = boundaries(a)
    first = a['gold'][stops[:-1],1]
    positions = np.cumsum(a['sizes']) - a['sizes']
    atoms = a['atoms']
    types = atoms[positions,1]
    offset, edges = a['offset'], a['edges']
    value_terms = atoms[:,0] == VALUE
    target = types == VIEW
    candidate = types == LITERAL
    assert len(a['memory']) == len(starts)
    assert np.all((a['memory'] >= 0) & (a['memory'] < first))

    @lru_cache(maxsize=None)
    def literals(symbol):
        start = positions[symbol]
        idx = np.flatnonzero(value_terms[start+3:start+a['sizes'][symbol]]) + start+3
        return tuple((int(atoms[k-1,0]),int(atoms[k,1])) for k in idx)

    @lru_cache(maxsize=None)
    def references(symbol):
        return tuple(int(v)-c for v in edges[offset[symbol]:offset[symbol+1],0] if v >= c)

    for base, n, world in zip(starts, first, a['memory'], strict=True):
        w = a['wire'][base:base+n]
        matches = defaultdict(list)
        for obj in np.flatnonzero(target[w[:world]]):
            symbol = w[obj]
            assert atoms[positions[symbol]+1,1] == STATE
            for slot, value in literals(symbol):
                matches[value].append((int(obj), slot))
        if not matches:
            yield []
            continue
        sources, links = set(), []
        for i in np.flatnonzero(candidate[w[world:]]) + world:
            symbol = w[i]
            assert atoms[positions[symbol]+1,1] == INPUT
            for _, value in literals(symbol):
                for obj, slot in matches.get(value, ()):
                    links.append((int(i), obj, code(slot, False)))
            for ref in references(symbol):
                assert ref < n
                if types[w[ref]] == EVIDENCE:
                    sources.update(references(w[ref]))
                else:
                    sources.add(ref)
        for i in sorted(sources):
            assert i < n
            if i < world or types[w[i]] not in SYNTAX:
                continue
            for value in sorted({v for _,v in literals(w[i])}):
                for obj, slot in matches.get(value, ()):
                    links.append((i, obj, code(slot, True)))
        yield links


def arrays(a, constants):
    groups = list(sequences(a, constants))
    sizes = np.array(list(map(len,groups)), dtype=np.int32)
    links = np.array([t for group in groups for t in group], dtype=np.int64).reshape(-1,3)
    return sizes, links
