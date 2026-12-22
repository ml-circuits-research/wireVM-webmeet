"""Read only structural fields of the assigned input4 graph and gold program."""
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path
import runpy

HERE = Path(__file__).resolve().parent
INSPECT = HERE.parent / 'effects92/inspect.py'
# Reading this file as a module loads its codec. Its audit() is never invoked.
codec = runpy.run_path(str(INSPECT))
Graph, arrays, programs, seed = (codec[k] for k in ('Graph', 'arrays', 'programs', 'seed'))
UNKNOWN = 'unknown'
FORMS = ('imperative', 'interrogative', 'declarative', 'fragment', 'nonfinite')
SYN = ('syntax.clause', 'syntax.nominal', 'syntax.coordination', 'syntax.relation')
WORLD = ('draw.node', 'draw.edge', 'draw.group', 'draw.bar', 'draw.view', 'draw.focus',
         'draw.revision', 'draw.pending', 'draw.selection', 'profile.open-reading')
TYPES = {seed(k): k for k in (*SYN, *WORLD, 'draw.result', 'draw.outcome', 'channel.turn')}
FORM = {seed(k): k for k in FORMS}
STATUS = {seed(k): k for k in ('found', 'missing', 'ambiguous', 'conflict', 'changed',
                                'valid', 'invalid', 'ok', 'question', 'selected', 'answer')}
# These are field names of findObjects(), not words or values from a visitor.
FIELDS = sorted(('label', 'kind', 'colour', 'size', 'shape', 'side', 'ordinal', 'rank',
                 'reverse', 'focus', 'relative', 'anchor', 'extremum'))
BASIS = {}
for n in range(1, len(FIELDS) + 1):
    for group in combinations(FIELDS, n):
        key = seed(' '.join(group))
        assert key not in BASIS
        BASIS[key] = group


def role_hash(symbol):
    h = 2166136261
    for b in ('r' + symbol).encode():
        h = ((h ^ b) * 16777619) & 0xffffffff
    return h or 1


@lru_cache(None)
def role(typ, key, kind, index=0):
    # models/common/encoder.mjs binds role and value with different seeds.
    return role_hash(json.dumps([typ, key, kind, index], separators=(',', ':')))


def slots(g, pos):
    sym = g.symbol(pos)
    atoms = g.atoms
    for j in range(2 * (g.starts[sym] + 3), 2 * g.starts[sym + 1], 4):
        yield atoms[j], atoms[j+1]


FORM_ROLE = role('syntax.clause', 'form', 'atom')
ELLIPSIS = role('syntax.clause', 'ellipsis', 'ref')
NEG = {role(t, 'negation', 'str') for t in ('syntax.clause', 'syntax.relation')}
GUESS = role('draw.outcome', 'guessed', 'atom')
BASIS_ROLE = role('draw.outcome', 'basis', 'str')
BOARD_ROLES = {role('draw.view', t, 'str'): t for t in ('label', 'colour', 'shape', 'size')}
# Count equality of packed literal multisets only. No dictionary of literal hashes.
VALUE_ROLE = role_hash('value')


def syntax(g, ctx):
    # The final channel.turn is the current request, after any transcript.
    # A missing current turn must never turn the previous question into input.
    turns = [p for p in range(g.world, g.limit) if g.kind(p) == 'channel.turn']
    current = len(turns) == len(ctx.get('turns', ())) + 1
    members = g.refs(turns[-1]) if current else ()
    counts, forms, literals = Counter(), [], []
    for ptr in members:
        if not g.world <= ptr < g.limit:
            continue
        typ = TYPES.get(g.value(ptr))
        if typ not in SYN:
            continue
        counts[typ] += 1
        form = UNKNOWN
        start = 2 * g.starts[g.symbol(ptr)]
        for j, (r, v) in enumerate(slots(g, ptr)):
            if r == FORM_ROLE:
                form = FORM.get(v, UNKNOWN)
            elif r == ELLIPSIS:
                counts['ellipsis'] += 1
            elif r in NEG:
                counts['negative'] += 1
            # Literal and reference slots have different unbound roles.
            # Keep only the string slots. Never compare to a lexical table.
            if r != FORM_ROLE and g.atoms[start + 8 + 4*j] == VALUE_ROLE and (
                    typ != 'syntax.relation' or r != role(typ, 'attachment', 'atom')):
                literals.append(v)
        if typ == 'syntax.clause':
            forms.append(form)
    unique = set(forms)
    frame = forms[0] if len(unique) == 1 else 'mixed' if forms else UNKNOWN
    if counts['ellipsis']:
        frame += '+ellipsis'
    if counts['negative']:
        frame += '+negation'
    return dict(frame=frame, forms=','.join(forms) or UNKNOWN, clauses=len(forms),
                ellipses=counts['ellipsis'], negations=counts['negative'],
                coordinations=counts['syntax.coordination'], relations=counts['syntax.relation'],
                turnEvidence='current' if current else UNKNOWN,
                inventory=sha256(json.dumps(sorted(literals)).encode()).digest() if literals else None)


def board(g):
    counts, attrs, focus = Counter(), {}, []
    for pos in range(g.base, g.world):
        typ = TYPES.get(g.value(pos))
        counts[typ] += 1
        if typ == 'draw.focus':
            focus.extend(g.refs(pos))
        if typ == 'draw.view':
            obj, *rest = g.refs(pos)
            if g.kind(obj) == 'draw.node':
                attrs[obj] = {BOARD_ROLES[k]: v for k, v in slots(g, pos) if k in BOARD_ROLES}
    nodes, edges = counts['draw.node'], counts['draw.edge']
    if not counts['draw.revision']:
        kind = UNKNOWN
    elif not nodes and not edges and not counts['draw.group'] and not counts['draw.bar']:
        kind = 'empty'
    elif edges:
        kind = 'withEdges'
    elif nodes > 1:
        kind = 'multipleNodes'
    elif nodes == 1:
        kind = 'singleNode'
    else:
        kind = 'other'
    collision = {}
    for key in ('label', 'colour', 'shape', 'size'):
        values = [a[key] for a in attrs.values() if key in a]
        collision['shared' + key.title()] = int(len(set(values)) < nodes) if len(values) == nodes else UNKNOWN
    return dict(board=kind, nodes=nodes, edges=edges, groups=counts['draw.group'],
                bars=counts['draw.bar'], pending=counts['draw.pending'],
                selected=int(bool(focus)), openQuestions=counts['profile.open-reading'], **collision), set(focus)


def describe(fields):
    # A side identifies an axis end, but its direction is absent in the receipt.
    # A rank also conflates first, last and middle. Do not guess their orientation.
    if not fields:
        return UNKNOWN
    tags = []
    keys = set(fields)
    if 'label' in keys:
        tags.append('name')
    tags.extend(x for x in ('colour', 'shape', 'size', 'extremum') if x in keys)
    if 'focus' in keys:
        tags.append('focus')
    if 'relative' in keys:
        tags.append('relative')
    if 'reverse' in keys:
        tags.append('fromEnd')
    elif 'side' in keys:
        tags.append('sideUnspecified')
    elif 'rank' in keys:
        tags.append('rankUnspecified')
    elif 'ordinal' in keys:
        tags.append('fromStart')
    return '+'.join(tags) or ('kind' if 'kind' in keys else UNKNOWN)


def receipt(g, c):
    wanted = 'draw.outcome' if c['op'] == 'find' else 'draw.result'
    for pos in range(c['at']+1, c['end']):
        if g.value(pos) != seed(wanted):
            continue
        refs = g.refs(pos)
        if len(refs) < 2 or refs[0] != c['at'] or g.kind(refs[1]) != 'draw.revision':
            continue
        fields = dict(slots(g, pos))
        status = STATUS.get(fields.get(role(wanted, 'status', 'atom')), UNKNOWN)
        if wanted == 'draw.result':
            return dict(status=status)
        matches = tuple(refs[2:])
        found = status == 'found' and len(matches) == 1
        basis = BASIS.get(fields.get(BASIS_ROLE)) if found else None
        return dict(status=status, matches=matches, pointer=matches[0] if found else None,
                    guessed=GUESS in fields, basis='+'.join(basis) if basis else UNKNOWN,
                    description=describe(basis), hint=c['args']['query'])
    return dict(status=UNKNOWN)


# Current explicit reference roles in the diagram menu. Domains vary at endpoints91.
REFERENCES = frozenset(['target', 'edge', 'anchor', 'from', 'to', 'start', 'other', 'member',
                        'first', 'second', 'members', 'selection', 'choice'])
BUILDERS = frozenset(['find', 'all', 'pair', 'include'])
READS = frozenset(['count', 'examples', 'explain', 'export', 'help', 'inspect', 'inventory'])
CONTEXT = frozenset(['ask', 'ask-link', 'cancel', 'select'])


def annotate(g, calls, focus):
    """Consume only the adjacent, uniquely attributable prefix of lookup receipts."""
    prefix = []
    for i, c in enumerate(calls):
        c.update(index=i, targets={}, receipt='-', prefix=[])
        if c['op'].startswith('tool.'):
            prefix = []
            continue
        r = receipt(g, c)
        c['receipt'] = r['status']
        if c['op'] == 'find':
            prefix.append(r)
            c['lookup'] = r
            continue
        c['prefix'] = prefix
        for name, p in c['args'].items():
            if name not in REFERENCES:
                continue
            matches = [item for item in prefix if item.get('pointer') == p]
            origin = g.scope(p)
            route = 'direct'
            desc = basis = UNKNOWN
            if len(matches) == 1:
                hit = matches[0]
                basis = hit['basis']
                desc = hit['description']
                route = 'guessedLookup' if hit['guessed'] else 'lookup'
            elif len(matches) > 1:
                route = 'multipleLookups'
            elif g.kind(p) == 'vm.value':
                route = 'valueHint'
            elif g.kind(p) == 'draw.selection':
                route = 'selection'
            c['targets'][name] = dict(p=p, kind=g.kind(p) or UNKNOWN, route=route,
                                      description=desc, basis=basis, origin=origin,
                                      startedFocused=p in focus)
        prefix = []


def transfer(old_graph, old, new_graph, new, trace, reference):
    """Recover only the endpoint receipt whose lookup was demonstrably removed."""
    assert all(trace.get(k) == reference.get(k) for k in ('id', 'parent', 'input', 'before', 'after'))
    changes = (trace.get('relabel') or {}).get('changes', [])
    if not changes:
        assert [c['op'] for c in old] == [c['op'] for c in new]
        return 0
    assert trace['relabel']['originalLabels'] == reference['labels']
    removed = set()
    by_step = {}
    for change in changes:
        step = change['step']
        assert old[step]['op'] == 'arrow' and step not in by_step
        by_step[step] = change
        for j in range(step-change['removed'], step):
            assert j >= 0 and j not in removed and old[j]['op'] == 'find'
            removed.add(j)
    paired = 0
    for i, c in zip((j for j in range(len(old)) if j not in removed), new, strict=True):
        assert old[i]['op'] == c['op']
        if i not in by_step:
            continue
        n = 0
        for name, slot in c['targets'].items():
            if slot['route'] != 'valueHint':
                continue
            before = old[i]['targets'][name]
            receipts = [old[j]['lookup'] for j in range(i-by_step[i]['removed'], i)
                        if old[j]['lookup'].get('pointer') == before['p']]
            assert len(receipts) == 1 and not receipts[0]['guessed']
            hint = receipts[0]['hint']
            assert old_graph.kind(hint) == 'vm.value' and old_graph.scope(hint) == 'input'
            assert new_graph.scope(slot['p']) == 'input' and hint == slot['p']
            assert old_graph.value(hint, 3) == new_graph.value(slot['p'], 3)
            slot.update(description=receipts[0]['description'], basis=receipts[0]['basis'],
                        route='parentLookup', startedFocused=before['startedFocused'],
                        sourceObject=before['p'])
            n += 1
        assert n == by_step[i]['removed']
        paired += n
    assert paired == len(removed)
    return paired
