"""Observable wire counts, one immutable snapshot per existing choose marker."""
from collections import Counter
from functools import lru_cache
import json

import numpy as np

from quantity100.patch import seed

VERSION = 'progress122.visible.v1'
HIDDEN = 24


def role(kind, key, slot):
    return seed('r' + json.dumps([kind, key, slot, 0], separators=(',', ':')))


STATE, INPUT, EVENT, TURN, LABEL, NODE, CLAUSE, EVIDENCE, VALUE = (
    seed('v' + t) for t in ('state','input','execution','channel.turn','vm.value',
                            'draw.node','syntax.clause','vm.evidence','choose'))
STATUS = {role(t, 'status', 'atom') for t in ('draw.outcome','draw.result')}
FORM = role('syntax.clause', 'form', 'atom')
NAME = role('draw.node','label','str')
TEXT = role('vm.value','text','str')
LITERAL, TYPE, ORIGIN, CHOOSE = map(seed, ('rvalue','rtype','rsource','rcontrol'))
FIELDS = {FORM, NAME, TEXT, *STATUS}


def decoder(atoms, sizes, edges, offset, constants):
    """Normalize physical linked symbols. Reference indices are session-local."""
    base = (np.cumsum(sizes)-sizes).tolist()
    pairs, refs = memoryview(atoms), memoryview(edges)
    sizes, offset = sizes.tolist(), offset.tolist()

    @lru_cache(maxsize=None)
    def symbol(code):
        start, n = base[code], sizes[code]
        if n == 1:
            assert pairs[start,0] == CHOOSE and pairs[start,1] == VALUE
            return None
        assert n >= 3 and n % 2 and pairs[start,0] == TYPE and pairs[start+1,0] == ORIGIN
        kind, origin = pairs[start,1], pairs[start+1,1]
        links = tuple((refs[i,0]-constants, refs[i,1]) for i in range(offset[code],offset[code+1]))
        slots, tag = (), None
        if kind in (CLAUSE, LABEL, NODE) or origin == EVENT:
            for j in range(start+3,start+n,2):
                if pairs[j,0] in FIELDS and pairs[j+1,0] == LITERAL:
                    assert tag is None
                    tag = pairs[j,0], pairs[j+1,1]
        if origin == INPUT:
            slots = tuple(pairs[j,0] for j in range(start+3,start+n,2))
        return kind, origin, links, slots, tag
    return symbol


def kind_name(row):
    tag = row[4]
    return 'f'+str(tag[1]) if tag and tag[0] == FORM else str(row[0])


def initial(rows):
    """Only state and input wires before the first choice. No future symbols."""
    counts = Counter()
    current = None
    names, addresses = set(), {}
    for i,row in enumerate(rows):
        kind, origin, links, _, tag = row
        if origin == STATE:
            counts['world/'+str(kind)] += 1
            if kind == NODE and tag and tag[0] == NAME:
                names.add(tag[1])
        else:
            assert origin == INPUT
            if kind == TURN:
                current = i
            if kind == LABEL and tag and tag[0] == TEXT:
                addresses[i] = tag[1]
    # The latest visible input turn explicitly declares the membership
    # of its syntax graph. Shared context outside this graph stays separate.
    members = [i for i,_ in rows[current][2]] if current is not None else []
    graph = set(members)
    assert all(0 <= i < len(rows) and rows[i][1] == INPUT for i in graph)
    for i,row in enumerate(rows):
        if row[1] == INPUT and i not in graph:
            counts['context/'+str(row[0])] += 1
    prev = None
    for i in members:
        row = rows[i]
        t = kind_name(row)
        counts['kind/'+t] += 1
        for slot in row[3]:
            counts['slot/'+str(slot)] += 1
        for j,r in row[2]:
            if j in graph:
                counts[f'link/{r}/{rows[j][0]}'] += 1
        if row[0] == CLAUSE:
            if prev:
                counts['adjacent/'+prev+'/'+t] += 1
            prev = t
    if members:
        counts['first/'+kind_name(rows[members[0]])] += 1
        counts['final/'+kind_name(rows[members[-1]])] += 1
    on_board = {i for i,name in addresses.items() if name in names}
    sources = {}
    for i in addresses:
        source = set()
        for j,_ in rows[i][2]:
            if j in graph:
                source.add(j)
            elif 0 <= j < len(rows) and rows[j][0] == EVIDENCE:
                source.update(k for k,_ in rows[j][2] if k in graph)
        sources[i] = source
        counts['mentions'] += len(source)
        counts['shared'] += int(len(source)>1)
        if i in on_board:
            counts['onBoardMentions'] += len(source)
    counts['onBoard'] = len(on_board)
    counts['addresses'] = len(addresses)
    counts['members'] = len(graph)
    return counts, on_board, sources, set(addresses.values())


def snapshots(rows):
    """Consume a single session from left to right. Markers are not actions."""
    visible, block = [], []
    seen, used_sources = set(), set()
    used_board = prior = 0
    last = None
    total = None
    for row in rows:
        if row is not None:
            visible.append(row)
            if total is not None:
                assert row[1] == EVENT
                block.append(row)
            continue
        recent = Counter()
        if total is None:
            total, on_board, sources, values = initial(visible)
        else:
            total['steps'] += 1
            if block:
                current = str(block[0][0])
                total['head/'+current] += 1
                recent['lastHead/'+current] += 1
                if last is not None:
                    recent['previousHead/'+last] += 1
                last = current
            for kind,_,links,_,tag in block:
                total['event/'+str(kind)] += 1
                recent['last/'+str(kind)] += 1
                if tag and tag[0] in STATUS:
                    code = str(kind)+'/'+str(tag[1])
                    total['status/'+code] += 1
                    recent['lastStatus/'+code] += 1
                if kind == NODE and tag and tag[0] == NAME and tag[1] in values:
                    total['publishedMatch'] += 1
                for j,_ in links:
                    if j in sources:
                        total['mentioned'] += 1
                        recent['lastMentioned'] += 1
                        if j in seen:
                            total['reused'] += 1
                        else:
                            seen.add(j)
                            used_board += int(j in on_board)
                            used_sources.update(sources[j])
                    if j >= 0:
                        assert j < len(visible)
                        if visible[j] is not None and visible[j][0] == NODE:
                            key = 'existing' if visible[j][1] == STATE else 'published'
                            total['reference/'+key] += 1
                            recent['lastReference/'+key] += 1
            block.clear()
        recent.update(total)
        recent.update(distinctUsed=len(seen), unused=len(sources)-len(seen),
                      unusedOnBoard=len(on_board)-used_board, usedOnBoard=used_board,
                      covered=len(used_sources),uncovered=total['members']-len(used_sources))
        visible.append(None)
        prior += 1
        yield {k:v for k,v in recent.items() if v}
    assert prior and not block and visible[-1] is None


def extract(wire, lens, atoms, sizes, edges, offset, constants):
    """No target table, mask, action strings or request text in this interface."""
    decode = decoder(atoms, sizes, edges, offset, constants)
    markers = np.flatnonzero(sizes[wire] == 1)
    keys, base, n, largest = {}, 0, 0, 0
    # Use local compact columns rather than expanding the whole training vocabulary.
    pieces = []
    for length in lens.tolist():
        rows = map(decode,wire[base:base+length].tolist())
        for counts in snapshots(rows):
            columns = [keys.setdefault(k,len(keys)) for k in counts]
            values = list(counts.values())
            largest = max(largest,max(values,default=0))
            pieces.append((columns,values))
            n += 1
        base += length
    assert n == len(markers) and base == len(wire)
    assert largest <= np.iinfo(np.uint16).max
    data = np.zeros((n,len(keys)),dtype=np.uint16)
    for i,(columns,values) in enumerate(pieces):
        data[i,columns] = values
    return markers,list(keys),data
