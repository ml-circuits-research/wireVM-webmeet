"""Training targets from committed draw-node receipts. Never import in inference."""
from collections import Counter, defaultdict

import numpy as np

from bindings141.labels import (ADD, ARROW, FIND, EVENT, CHANGED, NODE, NAME, ID, TITLE,
                                RESULT, REVISION, VIEW, EDGE, Board, actual_call, by_type,
                                changed, current, decoder, kind, ref, single)
from quantity100.patch import boundaries
from roles103.registry import graded

VERSION = 'nodes146.train.v1'
OTHER_OBJECTS = {EDGE, kind('draw.group'), kind('draw.bar')}
PENDING = kind('draw.pending')
ANSWER = kind('answer')
WRITE = kind('changed')


def board_type(initial):
    if len(by_type(initial, REVISION)) != 1:
        return 'unknown'
    if by_type(initial, NODE):
        return 'nodes'
    if any(w.type in OTHER_OBJECTS for w in initial.values()):
        return 'other'
    return 'empty'


def status(events, head, operation):
    """Only independently linked, completed diagram transactions justify negatives."""
    if by_type(events, PENDING):
        return 'question'
    if operation == FIND:  # Board.update checks the actual lookup result.
        return None
    _, result = single(events, RESULT)
    if ref(result, 'draw.result', 'by') != head:
        return 'unconfirmedResult'
    code = result.fields.get(CHANGED, (None,))[0]
    if code == ANSWER:
        return None
    if code != WRITE:
        return 'otherStatus'
    rev, revision = single(events, REVISION)
    if (rev is None or ref(revision, 'draw.revision', 'by') != head or
            ref(result, 'draw.result', 'revision') != rev):
        return 'unlinkedRevision'
    return None


def creation(board, events, head, name, linked, legal, supported, spans, length, active, opmask, decision):
    """Separate an accepted creation, its typed hint, and its optional interval."""
    obj, node = single(events, NODE)
    view = changed(events, head, obj)
    title = node.fields.get(NAME) if node else None
    if not linked:
        failure = 'unlinkedCall'
    elif not view:
        failure = 'noCommittedNode'
    elif ID not in node.fields or node.fields[ID] in board.ids.values():
        failure = 'missingOrUsedIdentity'
    elif title is None or view.fields.get(TITLE) != title:
        failure = 'inconsistentPublishedTitle'
    else:
        failure = None
    alternatives = board.by_value.get(title, [])
    live = sorted(k for k, v in board.labels.items() if v == title)
    losses = [failure] if failure else []
    if name not in board.offered:
        losses.append('notOffered')
    elif name not in alternatives:
        losses.append('differentTitle')
    if len(alternatives) > 1:
        losses.append('ambiguousAddresses')
    if live:
        losses.append('existingTitle')
    if name not in legal:
        losses.append('notLegal')
    if name not in supported:
        losses.append('noCurrentSupport')
    # Address identification is measurable even on packs with no coordinates.
    exact = not losses
    if not length:
        losses.append('noOrder')
    elif name not in spans:
        losses.append('missingInterval')
    if not active:
        losses.append('inactive')
    if not opmask:
        losses.append('maskedOperation')
    return dict(decision=decision, object=obj, name=name, failure=failure, accepted=failure is None,
                exact=exact, alternatives=alternatives, live=live, losses=losses,
                target=None if losses else name, objectsBefore=len(board.labels),
                intervals=spans.get(name, []), laterEdges=[], usedIn=[])


def episode(symbols, menu, choices, order, *, levels, row=0, offset=0, active=None, opmask=None,
            fragment=False):
    """Verify calls at the prefix where they were made. Keep all physical positions."""
    c = menu['constants']
    markers = [i for i, symbol in enumerate(symbols) if symbol is None]
    assert markers == [x[1] for x in choices] and markers[-1] == len(symbols)-1
    assert all(q[0] == row for q in choices)
    assert choices[-1][2] == 0 and all(q[2] > 0 for q in choices[:-1])
    active = [True]*len(markers) if active is None else list(active)
    opmask = [True]*len(markers) if opmask is None else list(opmask)
    assert len(levels) == c+len(symbols) and len(active) == len(opmask) == len(markers)
    initial = {c+i:w for i, w in enumerate(symbols[:markers[0]])}
    offered, supported, spans = current(initial, order)
    board = Board(initial, offered)
    opening = board_type(initial)
    domain = menu['domain'][menu['ops'].index(ADD)][0]
    legal = {p for p in offered if domain[levels[p]]}
    local = {p:i for i, p in enumerate(spans)}
    initial_names = set(board.labels.values())
    known = {p for p in spans if offered[p] in initial_names}
    eligible = legal & supported & spans.keys()
    issues = []
    if not order['length']:
        issues.append('noOrder')
    if not eligible:
        issues.append('noCandidates')
    if eligible != offered.keys():
        issues.append('incompleteCandidates')
    if len(board.by_value) != len(offered):
        issues.append('duplicateAddressValue')
    if not all(active):
        issues.append('inactive')
    if not all(opmask):
        issues.append('maskedOperation')
    if opening == 'unknown':
        issues.append('missingBoard')
    if by_type(initial, PENDING):
        issues.append('priorQuestion')
    if len(choices) == 1:
        issues.append('noOperation')

    nodes, other, prior, operation_issues, uses = [], [], {}, [], defaultdict(list)
    for i, (begin, end) in enumerate(zip(markers, markers[1:])):
        index = choices[i][2]
        operation = menu['ops'][index]
        args = dict(zip(menu['slots'][index], choices[i][3:]))
        decision = i+offset
        head = c+begin+1
        events = {c+j:symbols[j] for j in range(begin+1, end)}
        assert all(w.origin == EVENT for w in events.values())
        linked = actual_call(events, head, operation, args)
        fault = 'unlinkedCall' if not linked else status(events, head, operation)
        if fault:
            operation_issues.append([decision, operation, fault])
            issues.append(fault)
        if linked:
            for slot, p in args.items():
                if p in offered:
                    uses[p].append([decision, operation, slot])
                if p in prior:
                    prior[p]['usedIn'].append([decision, operation, slot])
        if operation == ADD:
            entry = creation(board, events, head, args['name'], linked, legal, supported, spans,
                             order['length'], active[i], opmask[i], decision)
            nodes.append(entry)
            entry['local'] = local.get(entry['target'])
            if entry['accepted']:
                prior[entry['object']] = entry
            if entry['target'] is None:
                issues.append('unknownCreation')
        else:
            other.extend([decision, p, operation] for p, _ in by_type(events, NODE))
        if operation == ARROW and linked:
            edge, _ = single(events, EDGE)
            view = changed(events, head, edge)
            subjects = [args.get(k) for k in ('from', 'to')]
            if (not view or subjects[0] == subjects[1] or
                    not all(o in board.labels for o in subjects) or
                    [ref(view, 'draw.view', k) for k in ('from', 'to')] != subjects):
                issues.append('unprovenArrow')
            else:
                for role, obj in zip(('from', 'to'), subjects):
                    if obj in prior:
                        prior[obj]['laterEdges'].append([decision, role])
        board.update(events, head, operation, args, decision)
    if board.rejected:
        issues.append('rejectedEvidence')
    if other:
        issues.append('otherPublisher')
    targets = [t['target'] for t in nodes if t['target'] is not None]
    if len(set(targets)) < len(targets):
        issues.append('reusedTarget')
    for item in nodes:
        p = item['name']
        item['inInitial'] = p in known
        item['sameAddressUses'] = [link for link in uses.get(p, []) if link[0] != item['decision']]
        item['stillNamed'] = p in offered and board.labels.get(item['object']) == offered[p]
    extras = eligible - set(targets)
    return dict(row=row, offset=offset, markers=markers, opmask=opmask, active=active,
                opening=opening, length=order['length'], offered=len(offered), legal=len(legal),
                eligible=len(eligible), initialKnown=len(known), extras=len(extras),
                extrasOnBoard=len(extras & known), extrasOtherArgument=len(extras & uses.keys()),
                extrasUnused=len(extras - uses.keys()), fragment=fragment,
                issues=sorted(set(issues)), operationIssues=operation_issues, rejected=board.rejected,
                nodes=nodes, other=other, spans=order['spans'])


def extract(a, menu, orders, mass, fragment):
    """Decode a single registered training pack. No development material allowed."""
    c = menu['constants']
    assert menu['slots'][menu['ops'].index(ADD)] == ['name']
    fixed = a['types'][1:c+1].tolist()
    active, _ = graded(a, mass)
    opmask = a.get('mask', np.ones(len(active), bool)) > 0
    starts, steps = boundaries(a)
    gold = a['gold']
    markers = np.flatnonzero(a['sizes'][a['wire']] == 1)
    assert np.array_equal(markers, starts[gold[:, 0]]+gold[:, 1])
    decode = decoder(a)
    try:
        for i, order in zip(range(len(starts)), orders, strict=True):
            lo, hi = map(int, steps[i:i+2])
            ix = a['wire'][starts[i]:starts[i]+a['lens'][i]]
            yield episode(list(map(decode, ix.tolist())), menu, gold[lo:hi].tolist(), order,
                          levels=fixed+a['types'][ix].tolist(), row=i, offset=lo,
                          active=active[lo:hi].tolist(), opmask=opmask[lo:hi].tolist(),
                          fragment=fragment)
    finally:
        decode.cache_clear()
