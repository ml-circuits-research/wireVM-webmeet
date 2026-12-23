"""Offline labels for directed relations. No code in this file belongs in a policy.

All addresses include the public prefix. A decision index is a row of the
original pack's gold table. An interval is a half-open spans132 coordinate.
"""
from collections import defaultdict
from functools import lru_cache
from typing import NamedTuple

import numpy as np

from order106.program import field, kind
from quantity100.patch import boundaries, seed
from roles103.registry import graded

VERSION = 'bindings141.train.v1'
FIELDS = ('atoms', 'terms', 'sizes', 'edges', 'offset', 'types', 'lens',
          'wire', 'gold', 'mask', 'dev')
ARROW, FIND, ADD = ('tool.draw-' + s for s in ('arrow', 'find', 'node'))
STATE, INPUT, EVENT = map(kind, ('state', 'input', 'execution'))
TURN, VALUE, EVIDENCE = map(kind, ('channel.turn', 'vm.value', 'vm.evidence'))
NODE, EDGE, VIEW, RESULT, OUTCOME, REVISION = map(
    kind, ('draw.node', 'draw.edge', 'draw.view', 'draw.result', 'draw.outcome', 'draw.revision'))
TYPE, SOURCE, LITERAL, CHOOSE = map(seed, ('rtype', 'rsource', 'rvalue', 'rcontrol'))
NAME, TITLE, TEXT, ID = [field(k, s, 'str') for k, s in (
    ('draw.node', 'label'), ('draw.view', 'label'), ('vm.value', 'text'), ('draw.node', 'id'))]
CHANGED = field('draw.result', 'status', 'atom')
FOUND = field('draw.outcome', 'status', 'atom')
GUESSED = field('draw.outcome', 'guessed', 'atom')


class Symbol(NamedTuple):
    type: int
    origin: int
    links: tuple   # (absolute physical address, typed role) in slot order
    fields: dict   # typed role -> (full value hash, learned value bucket)


def decoder(arrays):
    """Read typed numeric facts from a single pack. No lexical reconstruction."""
    a = arrays
    sizes = a['sizes'].tolist()
    starts = (a['sizes'].cumsum() - a['sizes']).tolist()
    offsets = a['offset'].tolist()
    atoms, terms, edges = (memoryview(a[k]) for k in ('atoms', 'terms', 'edges'))
    assert len(atoms) == len(terms) == sum(sizes)
    assert len(offsets) == len(sizes) + 1 and offsets[-1] == len(edges)

    @lru_cache(maxsize=None)
    def symbol(code):
        base, n = starts[code], sizes[code]
        if n == 1:
            assert atoms[base, 0] == CHOOSE and atoms[base, 1] == kind('choose')
            return None
        assert n >= 3 and n % 2 and atoms[base, 0] == TYPE and atoms[base+1, 0] == SOURCE
        t, origin = atoms[base, 1], atoms[base+1, 1]
        links = tuple((edges[j, 0], edges[j, 1]) for j in range(offsets[code], offsets[code+1]))
        fields = {}
        if t in (NODE, VIEW, VALUE, RESULT, OUTCOME):
            for j in range(base+3, base+n, 2):
                key = atoms[j, 0]
                if atoms[j+1, 0] != LITERAL:
                    continue
                assert key not in fields and atoms[j, 1] == atoms[j+1, 1]
                fields[key] = atoms[j+1, 1], terms[j+1]
        return Symbol(t, origin, links, fields)
    return symbol


def ref(w, name, slot):
    """Require a single typed reference, including absence of a second occurrence."""
    if w is None or w.type != kind(name):
        return None
    first, second = field(name, slot, 'ref'), field(name, slot, 'ref', 1)
    values = [x for x, r in w.links if r == first or r == second]
    if len(values) == 1 and (values[0], first) in w.links:
        return values[0]
    return None


def member_ids(w, name, slot):
    roles = []
    for p, r in w.links:
        if r == field(name, slot, 'ref', len(roles)):
            roles.append(p)
    return tuple(roles)


def current(initial, order):
    """Accept direct or composite support owned by this input turn only."""
    assert all(w.origin in (STATE, INPUT) for w in initial.values())
    turn = max((p for p, w in initial.items() if w.origin == INPUT and w.type == TURN), default=None)
    members = set(member_ids(initial[turn], 'channel.turn', 'member')) if turn is not None else set()
    assert all(p in initial and initial[p].origin == INPUT for p in members)
    offered, supported = {}, set()
    for p, w in initial.items():
        if w.type != VALUE or w.origin != INPUT:
            continue
        assert TEXT in w.fields
        offered[p] = w.fields[TEXT]
        target = ref(w, 'vm.value', 'source')
        via = initial.get(target)
        if target in members:
            supported.add(p)
        elif via and via.type == EVIDENCE and via.origin == INPUT:
            owners = member_ids(via, 'vm.evidence', 'source')
            if owners and set(owners) <= members and ref(via, 'vm.evidence', 'turn') == turn:
                supported.add(p)
    spans = {p: intervals for p, intervals in order['spans']}
    assert len(spans) == len(order['spans']) and spans.keys() <= offered.keys()
    for intervals in spans.values():
        assert intervals and intervals == sorted(intervals)
        assert all(0 <= left < right <= order['length'] for left, right in intervals)
    return offered, supported, spans


def by_type(events, typ):
    return [(p, w) for p, w in events.items() if w.type == typ]


def single(events, typ):
    items = by_type(events, typ)
    return items[0] if len(items) == 1 else (None, None)


def changed(events, head, obj):
    """A write must publish the same object and revision as the committed result."""
    rev, revision = single(events, REVISION)
    _, result = single(events, RESULT)
    if obj is None or not result or not revision:
        return None
    if not (ref(revision, 'draw.revision', 'by') == head and
            ref(result, 'draw.result', 'by') == head and
            ref(result, 'draw.result', 'object') == obj and
            ref(result, 'draw.result', 'revision') == rev and
            result.fields.get(CHANGED, (None,))[0] == kind('changed')):
        return None
    views = [w for _, w in by_type(events, VIEW)
             if ref(w, 'draw.view', 'object') == obj and ref(w, 'draw.view', 'revision') == rev]
    return views[0] if len(views) == 1 else None


def actual_call(events, head, operation, args):
    w = events.get(head)
    if not w or w.type != kind(operation):
        return False
    return len(w.links) == len(args) and all(
        address >= 0 and address < head-1 and ref(w, operation, role) == address
        for role, address in args.items())


class Board:
    """Object identities come only from real handles, never from their insertion order."""

    def __init__(self, initial, offered):
        self.labels, self.ids, self.offered = {}, {}, offered
        self.published = {}
        self.by_value = defaultdict(list)
        for address, value in offered.items():
            self.by_value[value].append(address)
        self.origins = defaultdict(lambda: defaultdict(list))
        self.rejected = []
        for obj, w in by_type(initial, NODE):
            self.ids[obj] = w.fields[ID]
            self.labels[obj] = w.fields[NAME]
            self.published[obj] = -1
        # State handles and views describe the same revision.
        for _, view in by_type(initial, VIEW):
            o = ref(view, 'draw.view', 'object')
            if o in self.labels:
                assert self.labels[o] == view.fields[TITLE]

    def update(self, events, head, operation, args, decision):
        """Only successful calls within this prefix may ground a later arrow."""
        linked = actual_call(events, head, operation, args)
        for obj, w in by_type(events, NODE):
            self.ids[obj] = w.fields[ID]
        # An unlinked or failed write cannot manufacture a title witness.
        rev, revision = single(events, REVISION)
        _, result = single(events, RESULT)
        committed = (linked and revision and result and
                     ref(revision, 'draw.revision', 'by') == head and
                     ref(result, 'draw.result', 'by') == head and
                     ref(result, 'draw.result', 'revision') == rev and
                     result.fields.get(CHANGED, (None,))[0] == kind('changed'))
        for _, w in by_type(events, VIEW):
            obj = ref(w, 'draw.view', 'object')
            if obj not in self.ids:
                continue
            if not committed or ref(w, 'draw.view', 'revision') != rev or TITLE not in w.fields:
                self.labels.pop(obj, None)
                continue
            if self.labels.get(obj) != w.fields[TITLE]:
                self.published[obj] = decision
            self.labels[obj] = w.fields[TITLE]
        for _, result in by_type(events, RESULT):
            for i in range(len(self.labels)):
                removed = result.fields.get(field('draw.result', 'removed', 'str', i))
                if removed is None:
                    break
                for obj in [p for p in self.labels if self.ids[p] == removed]:
                    del self.labels[obj]
                    self.origins.pop(obj, None)

        if operation == FIND:
            _, outcome = single(events, OUTCOME)
            obj = ref(outcome, 'draw.outcome', 'object')
            query = args.get('query')
            if not linked or ref(outcome, 'draw.outcome', 'by') != head:
                issue = 'unlinkedLookup'
            elif outcome.fields.get(FOUND, (None,))[0] != kind('found') or obj not in self.labels:
                issue = 'noSingleNode'
            elif GUESSED in outcome.fields:
                issue = 'guessed'
            elif query not in self.offered:
                issue = 'nonCurrentQuery'
            else:
                self.origins[obj][query].append(['lookup', decision])
                return
            self.rejected.append([decision, issue, obj, query])
        elif operation == ADD:
            obj, node = single(events, NODE)
            name = args.get('name')
            view = changed(events, head, obj)
            if not linked or not view:
                issue = 'unlinkedCreation'
            elif name not in self.offered:
                issue = 'nonCurrentTitle'
            elif node.fields.get(NAME) != self.offered[name] or view.fields.get(TITLE) != self.offered[name]:
                issue = 'differentTitle'
            else:
                self.origins[obj][name].append(['creation', decision])
                return
            self.rejected.append([decision, issue, obj, name])

    def candidates(self, obj):
        """Preserve all causal aliases. A board equality needs exactly one owner."""
        witnesses = {p: list(v) for p, v in self.origins.get(obj, {}).items()}
        if obj in self.labels:
            name = self.labels[obj]
            if sum(value == name for value in self.labels.values()) == 1:
                for p in self.by_value.get(name, ()):
                    witnesses.setdefault(p, []).append(['board', self.published[obj]])
        return [[p, evidence] for p, evidence in sorted(witnesses.items())]


    def conflicts(self, obj, addresses):
        """A single literal may have proven links to several distinct live handles."""
        others = set()
        for key, value in self.labels.items():
            if key == obj:
                continue
            if any(p in self.origins.get(key, {}) or self.offered[p] == value for p in addresses):
                others.add(key)
        return sorted(others)


def relation(board, events, head, args, decision, intervals, supported, length, graded_step, opmask):
    """Prove direction against both the supervised call and the actual edited edge."""
    edge, _ = single(events, EDGE)
    view = changed(events, head, edge)
    drawn = [ref(view, 'draw.view', slot) for slot in ('from', 'to')]
    start, end = args['from'], args['to']
    subjects = [start, end]
    if not actual_call(events, head, ARROW, args):
        failure = 'unlinkedCall'
    elif start == end or start not in board.labels or end not in board.labels:
        failure = 'missingDistinctNodes'
    elif not view:
        failure = 'noCommittedView'
    elif drawn != subjects:
        failure = 'reversedEffect' if drawn == subjects[::-1] else 'differentEffect'
    else:
        failure = None

    evidence = [board.candidates(p) for p in subjects]
    choices = [[k for k, _ in side] for side in evidence]
    aliases = [board.conflicts(p, side) for p, side in zip(subjects, choices)]
    alternatives = [[a, b] for a in choices[0] for b in choices[1] if a != b]
    if not all(choices):
        address, issue = 'unknown', 'noBinding'
    elif any(aliases) or any(len(side) != 1 for side in choices) or len(alternatives) != 1:
        address, issue = 'ambiguous', 'ambiguousBinding'
    else:
        address, issue = 'exact', None
    status = 'unknown' if failure else address
    losses = [x for x in (failure, issue) if x]
    if not graded_step:
        losses.append('zeroWeightOrMasked')
    if not opmask:
        losses.append('maskedOperation')
    if not length:
        losses.append('noSourceOrder')
    if status == 'exact':
        pair, = alternatives
        if any(p not in supported for p in pair):
            losses.append('noCurrentSupport')
        if length and any(p not in intervals for p in pair):
            losses.append('noInterval')
    return dict(decision=decision, subjects=subjects, edge=edge, effect=drawn,
                evidence=evidence, aliases=aliases, alternatives=alternatives,
                address=address, status=status, failure=failure, losses=losses,
                pair=None if losses else alternatives[0])


def episode(symbols, menu, choices, order, *, row=0, offset=0, active=None, opmask=None,
            levels=None):
    """Static targets for one verified training episode, preserving full decision offsets.

    The choices array has the original gold columns (row, marker, op, args...).
    Labels may read the target edge. Its endpoint evidence strictly precedes
    the arrow. No future lookup or new object can resolve an earlier unknown.
    """
    c = menu['constants']
    markers = [i for i, w in enumerate(symbols) if w is None]
    assert markers == [t[1] for t in choices] and markers[-1] == len(symbols)-1
    assert all(q[0] == row for q in choices)
    assert choices[-1][2] == 0 and all(q[2] > 0 for q in choices[:-1])
    active = [True]*len(choices) if active is None else list(active)
    opmask = [True]*len(choices) if opmask is None else list(opmask)
    assert len(active) == len(opmask) == len(choices)
    initial = {c+i: w for i, w in enumerate(symbols[:markers[0]])}
    offered, supported, spans = current(initial, order)
    board = Board(initial, offered)
    edges, extra = [], []
    for i, (begin, end) in enumerate(zip(markers, markers[1:])):
        operation = choices[i][2]
        name = menu['ops'][operation]
        args = dict(zip(menu['slots'][operation], choices[i][3:]))
        decision = offset+i
        head = c+begin+1
        events = {c+j:symbols[j] for j in range(begin+1, end)}
        assert all(w.origin == EVENT for w in events.values())
        if name in (ADD, FIND, ARROW) and levels is not None:
            for slot, address in enumerate(args.values()):
                if address != -1:
                    assert 0 <= address < head-1 and menu['domain'][operation][slot][levels[address]]
        if name == ARROW:
            edges.append(relation(board, events, head, args, decision, spans, supported,
                                  order['length'], active[i], opmask[i]))
        else:
            # A different operation may also publish a new edge. The teacher
            # did not choose draw-arrow. Never treat such a prefix as negative.
            extra.extend([decision, p] for p, _ in by_type(events, EDGE))
        board.update(events, head, name, args, decision)
    used = {p for e in edges for side in e['evidence'] for p, _ in side}
    return dict(row=row, offset=offset, markers=markers, active=active, opmask=opmask,
                length=order['length'], offered=len(offered), aligned=len(spans),
                spans=[[p, spans[p]] for p in sorted(used) if p in spans],
                edges=edges, otherEdges=extra, rejected=board.rejected)


def remaining(record, decision):
    """Return positives and negative eligibility before an absolute gold decision."""
    i = decision - record['offset']
    assert 0 <= i < len(record['markers'])
    pairs, drawn, unknown = [], [], 0
    for item in record['edges']:
        if item['decision'] < decision:
            continue
        if item['pair'] is None:
            unknown += 1
        else:
            pairs.append(item['pair'])
            drawn.append(item['decision'])
    other = sum(d >= decision for d, _ in record['otherEdges'])
    safe = bool(record['length'] and not unknown and not other and record['active'][i]
                and all(record['opmask'][i:]))
    return dict(pairs=pairs, drawn=drawn, unknown=unknown, other=other, safe_negative=safe)


def extract(a, menu, orders, row_mass=None):
    """Yield one static label record per physical row, in physical order.

    orders is an iterable of numeric spans132 records. The caller verifies
    the pack and sidecar hashes. No inference, language or scene text is used.
    """
    n = len(a['lens'])
    if row_mass is None:
        row_mass = np.ones(n, dtype=np.float32)
    active, _ = graded(a, row_mass)
    opmask = a.get('mask', np.ones(len(active), dtype=bool)) > 0
    starts, steps = boundaries(a)
    decisions = a['gold'].tolist()
    flags = active.tolist()
    masks = opmask.tolist()
    if n:
        decode = decoder(a)
        c = menu['constants']
        head = np.cumsum(a['sizes'])-a['sizes']
        kinds = a['atoms'][head, 1]
        origins = a['atoms'][np.minimum(head+1, len(a['atoms'])-1), 1]
        has_edge = np.logical_or.reduceat(((kinds == EDGE) & (origins == EVENT))[a['wire']], starts)
        arrow = menu['ops'].index(ARROW)
        fixed = a['types'][1:c+1].tolist()
        first_marker = np.flatnonzero(a['sizes'][a['wire']] == 1)
        assert np.array_equal(first_marker, starts[a['gold'][:, 0]] + a['gold'][:, 1])
    for i, order in zip(range(n), orders, strict=True):
        lo, hi = map(int, steps[i:i+2])
        choices = decisions[lo:hi]
        assert choices[-1][2] == 0 and all(t[2] > 0 for t in choices[:-1])
        if has_edge[i] or any(t[2] == arrow for t in choices):
            ix = a['wire'][starts[i]:starts[i]+a['lens'][i]]
            symbols = list(map(decode, ix.tolist()))
            yield episode(symbols, menu, choices, order, row=i, offset=lo,
                          active=flags[lo:hi], opmask=masks[lo:hi], levels=fixed+a['types'][ix].tolist())
        else:
            yield dict(row=i, offset=lo, markers=[t[1] for t in choices],
                       active=flags[lo:hi], opmask=masks[lo:hi], length=order['length'],
                       aligned=len(order['spans']), spans=[], edges=[], otherEdges=[], rejected=[])
    if n:
        decode.cache_clear()
