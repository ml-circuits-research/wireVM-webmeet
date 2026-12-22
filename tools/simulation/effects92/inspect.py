"""Audit typed blend86 training programs. Reads local evidence and prints JSON.

Run from wireVM-webmeet with python3 -B tools/simulation/effects92/inspect.py
No policy, executor, reader, benchmark or message text is evaluated here.
"""
from array import array
import ast
from collections import Counter, defaultdict
from hashlib import sha256
import json
from pathlib import Path
import sys
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[3]
RUNS = ROOT / 'runs'
LOG = ROOT / 'tests/lineage/simulation'
SCHEDULE = LOG / 'blend86/schedule.json'
PIN = '919eae928db8458a9fb69a3babed7e6396d143c3b5c7f9bc1136b65fa2b05a46'
ADD = {'node', 'shape'}
EDIT = {'set', 'rename', 'scale'}
CORE = {'label', 'colour', 'shape', 'size'}
PROPERTY = CORE | {'background', 'style', 'font', 'tail', 'tip', 'route'}
OBJECT = {'draw.node', 'draw.edge', 'draw.group', 'draw.object'}
PROTECTED = {'delete', 'remove', 'ungroup', 'clear', 'clear-chart', 'reset', 'undo', 'redo'}
CONTEXT = {'ask', 'ask-link', 'complete-link', 'cancel', 'select', 'include', 'pair', 'all'}


def sha(buf):
    return sha256(buf).hexdigest()


def digest(path):
    h = sha256()
    with path.open('rb') as f:
        for piece in iter(lambda: f.read(1 << 20), b''):
            h.update(piece)
    return h.hexdigest()


def read(path, expected=None):
    data = path.read_bytes()
    if expected:
        assert sha(data) == expected, path
    return json.loads(data)


def seed(value):
    # Structural symbols only. No request literal is decoded.
    k = 2166136261
    for n in ('v' + value).encode():
        k = ((k ^ n) * 16777619) & 0xffffffff
    return k or 1


RESULT, OUTCOME, FOUND, CHANGED, EVIDENCE = map(seed, (
    'draw.result', 'draw.outcome', 'found', 'changed', 'vm.evidence'))


def array_view(z, name, kind, width=0):
    with z.open(name + '.npy') as f:
        assert f.read(8) == b'\x93NUMPY\x01\x00'
        size = int.from_bytes(f.read(2), 'little')
        header = ast.literal_eval(f.read(size).decode('ascii'))
        assert header['descr'] == kind and not header['fortran_order']
        rows, *tail = header['shape']
        assert tail == ([width] if width else [])
        data = memoryview(f.read()).cast({'|b1': 'B', '<i4': 'i', '<i8': 'q', '<u4': 'I', '<f4': 'f'}[kind])
        assert len(data) == rows * (width or 1)
        return data


def arrays(path):
    with ZipFile(path) as z:
        data = {k: array_view(z, k, '<i4') for k in ['lens', 'wire', 'types', 'sizes']}
        data['memory'] = array_view(z, 'memory', '<i8')
        data['offset'] = array_view(z, 'offset', '<i8')
        data['edges'] = array_view(z, 'edges', '<i8', 2)
        data['gold'] = array_view(z, 'gold', '<i4', 7)
        data['atoms'] = array_view(z, 'atoms', '<u4', 2)
        data['mask'] = array_view(z, 'mask', '<f4') if 'mask.npy' in z.namelist() else None
        assert not any(array_view(z, 'dev', '|b1'))
    starts = array('I', [0])
    for size in data.pop('sizes'):
        starts.append(starts[-1] + size)
    assert starts[-1] * 2 == len(data['atoms'])
    data['starts'] = starts
    return data


def short(name):
    return name.removeprefix('tool.draw-') if name else 'STOP'


def attached(source, info, meta, folder):
    # The four selected blend files preserve the order of the original scene
    # after whole development families have been filtered out.
    if 'accepted' not in info:
        return None
    slug = Path(source).name.removeprefix('blend86-')
    path = RUNS / slug / 'scene.jsonl'
    assert info['accepted'] == meta['accepted'] == digest(path)
    lock = read(folder / 'overlap.json', meta['overlap'])
    excluded = set(lock['excludeParents'])
    with path.open('rb') as data:
        for line in data:
            row = json.loads(line)
            if row['parent'] in excluded:
                continue
            assert row['split'] == 'train'
            yield row


def checked_input(row, trace, ops):
    if row is None:
        return 'earlierPack'
    assert row['id'] == trace['id'] and row['parent'] == trace['parent']
    assert [short(c['type']) for c in row['calls']] == ops
    if not row.get('sourceOrder'):
        return 'legacyReceipt'
    if any(not step.get('sourceOrder') for step in row.get('history', [])):
        return 'orderedCurrentOnly'
    return 'ordered'


class Graph:
    def __init__(self, data, classes, constants):
        self.__dict__.update(data)
        self.classes = classes
        self.constants = constants
        self.base = len(constants)
        self.begin = 0

    def start(self, limit, world):
        self.limit = self.base + limit
        self.world = self.base + world
        self.input_members = None

    def symbol(self, pos):
        return self.wire[self.begin + pos - self.base]

    def kind(self, pos):
        if pos < self.base:
            return self.constants[pos]['type']
        return self.classes[self.types[self.symbol(pos)]]

    def value(self, pos, slot=0):
        return self.atoms[2 * (self.starts[self.symbol(pos)] + slot) + 1]

    def refs(self, pos):
        idx = self.symbol(pos)
        return self.edges[2 * self.offset[idx]:2 * self.offset[idx+1]:2]

    def constant(self, pos):
        return self.constants[pos]['id'].removeprefix('p.') if pos < self.base else 'dynamic'

    def scope(self, pos):
        if pos < self.base:
            return 'catalog'
        if pos < self.world:
            return 'world'
        return 'input' if pos < self.limit else 'earlierCall'

    def receipt(self, call, expected):
        for j in range(call['at'] + 1, call['end']):
            if self.value(j) != expected:
                continue
            refs = self.refs(j)
            if len(refs) >= 2 and refs[0] == call['at'] and self.kind(refs[1]) == 'draw.revision':
                return self.value(j, 8), tuple(refs[2:])
        return None, ()

    def anchored(self, pos):
        # A packed argument of type vm.value can point to one syntax wire
        # directly or to vm.evidence with a turn and several syntax links.
        if pos < self.base:
            return True
        if not self.world <= pos < self.limit or self.kind(pos) != 'vm.value':
            return False
        if self.input_members is None:
            turn = next(p for p in range(self.limit-1, self.world-1, -1) if self.kind(p) == 'channel.turn')
            self.input_members = turn, set(self.refs(turn))
        turn, members = self.input_members
        refs = self.refs(pos)
        if len(refs) != 1:
            return False
        link = refs[0]
        if link in members:
            return True
        if link < self.world or self.value(link) != EVIDENCE:
            return False
        evidence = self.refs(link)
        return len(evidence) > 1 and evidence[0] == turn and all(p in members for p in evidence[1:])


def field(graph, call):
    op, args = call['op'], call['args']
    if op == 'set':
        return graph.constant(args['property'])
    return {'scale': 'sizeStep', 'rename': 'label', 'shape': 'autoNameShape',
            'node': 'namedNode'}.get(op, op)


def programs(graph, menu):
    gold, mask = graph.gold, graph.mask
    offset = 0
    for i, length in enumerate(graph.lens):
        graph.start(gold[offset+1], graph.memory[i])
        calls = []
        while True:
            j, step, op = gold[offset:offset+3]
            assert j == i
            keep = mask is None or mask[offset // 7] > 0
            offset += 7
            if not op:
                assert keep
                break
            values = dict(zip(menu['slots'][op], gold[offset-4:offset]))
            assert all(0 <= ptr < graph.base + step for ptr in values.values())
            call = dict(op=short(menu['ops'][op]), args=values, keep=keep,
                        at=graph.base + step + 1, end=graph.base + gold[offset+1])
            call['field'] = field(graph, call)
            calls.append(call)
        yield i, calls
        graph.begin += length
    assert offset == len(gold) and graph.begin == len(graph.wire)


def patterns(calls):
    return ' '.join(c['op'] for c in calls) or 'STOP'


def depends_on_removed_prefix(calls, start, end, target):
    # A fused edit can preserve the object itself and the final result handle.
    # A later pointer into an intermediate call/result is a separate dependency.
    left, right = calls[start]['at'], calls[end]['at']
    return any(left <= v < right and v != target
               for c in calls[end+1:] for v in c['args'].values())


def component(g, call, counts):
    op, args, prop = call['op'], call['args'], call['field']
    if op in EDIT:
        kind = g.kind(args['target'])
        counts['editByKind'][kind + '/' + op + '/' + prop] += 1
        if op == 'set':
            group = 'set' if prop in CORE else 'setOther' if prop in PROPERTY else 'dynamicProperty'
        elif op == 'scale':
            direction = g.constant(args['direction'])
            counts['step'][direction] += 1
            group = 'sizeStep' if direction in ('grow', 'shrink') else 'dynamicStep'
        else:
            group = 'rename'
        counts['editMapping'][group] += 1
    elif op in ADD:
        counts['addMapping'][prop] += 1


def observe(g, calls, quality, history, counts, local):
    ops = counts['operations']
    active = [c for c in calls if c['keep']]
    complete = len(active) == len(calls)
    ordered = quality in ('ordered', 'orderedCurrentOnly')
    names = [c['op'] for c in active]
    counts['inputs'][quality] += 1
    counts['programKinds']['complete' if complete else 'masked'] += 1
    counts['programKinds']['history' if history else 'first'] += 1
    counts['programLength'][len(active)] += 1
    counts['programs'][patterns(active)] += 1
    local[quality] += 1
    ops['STOP'] += 1
    edits, adds = [c for c in active if c['op'] in EDIT], [c for c in active if c['op'] in ADD]
    counts['addEditProgramCounts'][f'{len(adds)} adds {len(edits)} edits'] += 1
    if edits or adds:
        local['affectedPrograms'] += 1
        counts['affectedPrograms'][quality] += 1
        counts['affectedContexts']['history' if history else 'first'] += 1
        counts['affectedContexts']['mixed' if any(k.startswith('tool.') for k in names) else 'drawing'] += 1
        if any(k in PROTECTED for k in names):
            counts['affectedContexts']['protectedActionAlsoPresent'] += 1
        if any(k in CONTEXT for k in names):
            counts['affectedContexts']['selectionOrClarificationAlsoPresent'] += 1
    local['editCalls'] += len(edits)
    local['addCalls'] += len(adds)
    local['activeCalls'] += len(active)
    local['maskedCalls'] += len(calls) - len(active)
    for i, c in enumerate(calls):
        op = c['op']
        if not c['keep']:
            counts['maskedOperations'][op] += 1
            continue
        ops[op] += 1
        component(g, c, counts)
        for name, ptr in c['args'].items():
            tag = op + '.' + name
            counts['arguments'][tag] += 1
            counts['argumentSources'][tag + '/' + str(g.kind(ptr)) + '/' + g.scope(ptr)] += 1
        if op in EDIT | ADD:
            counts['inputByAction'][op + '/' + quality] += 1
        if i and calls[i-1]['keep']:
            counts['pairs'][calls[i-1]['op'] + ' ' + op] += 1
    if not complete or not (adds or edits):
        return

    # Receipts come from the original encoded execution, never from predicting
    # a new result or using the visitor's text to decide an operation.
    lookups, created = {}, {}
    last_write = -1
    for i, c in enumerate(calls):
        op, args = c['op'], c['args']
        if op == 'find':
            status, objects = g.receipt(c, OUTCOME)
            if status == FOUND and len(objects) == 1:
                lookups[objects[0]] = i
            continue
        if op not in EDIT | ADD:
            if op not in ('inspect', 'count', 'pair', 'include', 'select'):
                last_write = i
            continue
        status, returned = g.receipt(c, RESULT)
        c['changed'] = status == CHANGED
        c['anchored'] = all(g.anchored(p) for k, p in args.items() if k != 'target')
        counts['effectReceipts'][op + ('/changed' if c['changed'] else '/unconfirmed')] += 1
        counts['valueEvidence'][op + ('/bound' if c['anchored'] else '/missing')] += 1
        if op in ADD:
            fresh = [v for v in returned if c['at'] < v < c['end'] and g.kind(v) == 'draw.node']
            c['subject'] = fresh[0] if len(fresh) == 1 else None
            if c['subject'] is not None:
                created[c['subject']] = i
            counts['creationIdentity'][op + ('/newNode' if len(fresh) == 1 else '/unproven')] += 1
        else:
            target = c['subject'] = args['target']
            origin, lookup = created.get(target), lookups.get(target)
            if origin is not None:
                relation = 'freshAdjacent' if origin == i-1 else 'freshLater'
            elif g.scope(target) == 'earlierCall':
                relation = 'otherEarlierOutput'
            elif lookup is None:
                relation = 'noEarlierUniqueLookup'
            elif lookup == i-1:
                relation = 'immediateLookup'
            elif lookup > last_write:
                relation = 'earlierLookup'
            else:
                relation = 'lookupBeforeOtherAction'
            counts['subjectBinding'][relation] += 1
            counts['editDependencies'][op + '/' + relation] += 1
            if origin is not None and origin < i-1:
                gap = calls[origin+1:i]
                reason = ('protected' if any(t['op'] in PROTECTED for t in gap) else
                          'lookup' if any(t['op'] == 'find' for t in gap) else
                          'sameObjectEdits' if all(t.get('subject') == target and t['op'] in EDIT for t in gap)
                          else 'otherObjectOrTask')
                counts['nonadjacentNewTarget'][reason] += 1
        last_write = i

    # Enumerate maximal contiguous runs on the exact same object. A different
    # object, lookup, read, side task or history operation always ends the run.
    reductions = Counter()
    for i in range(len(calls)-1):
        a, b = calls[i:i+2]
        if a['op'] not in EDIT | ADD or b['op'] not in EDIT:
            continue
        category = 'add' if a['op'] in ADD else 'edit'
        relation = ('unproven' if a.get('subject') is None else
                    'same' if a['subject'] == b['subject'] else 'different')
        counts['adjacentObjects'][category + '/' + relation] += 1
        if relation != 'same':
            continue
        counts['adjacentFields'][a['field'] + ' ' + b['field']] += 1
        if a['op'] in EDIT and i and calls[i-1].get('subject') == a['subject']:
            continue
        j = i+1
        while j+1 < len(calls) and calls[j+1]['op'] in EDIT and calls[j+1]['subject'] == a['subject']:
            j += 1
        block = calls[i:j+1]
        fields = [t['field'] for t in block]
        counts['runs'][category + '/' + str(len(block))] += 1
        counts['runFields'][' '.join(fields)] += 1
        counts['runInputs'][category + '/' + quality] += 1
        counts['runContexts'][category + ('/history' if history else '/first')] += 1
        local[category + 'Runs'] += 1
        reductions[category + 'IdentityOnly'] += j - i

        def conditions(end):
            steps = calls[i:end+1]
            issues = []
            if not ordered:
                issues.append('noAssignedSourceOrder')
            if not all(t['changed'] for t in steps):
                issues.append('missingChangedReceipt')
            if not all(t['anchored'] for t in steps):
                issues.append('unboundValuePointer')
            if depends_on_removed_prefix(calls, i, end, a['subject']):
                issues.append('laterReferenceToIntermediate')
            props = [t['field'] for t in steps if t['op'] in EDIT]
            identities = ['size' if x == 'sizeStep' else x for x in props]
            if len(set(identities)) < len(identities):
                issues.append('repeatedField')
            if not all(x in CORE for x in props):
                issues.append('relativeOrOtherField')
            if category == 'add' and 'label' in props:
                issues.append('intermediateName')
            if a['op'] == 'shape' and 'shape' in props:
                issues.append('intermediateShape')
            return issues

        issues = conditions(j)
        for issue in issues:
            counts['runObstacles'][category + '/' + issue] += 1
        if not issues:
            reductions[category + 'ExplicitCoreOrdered'] += j - i
        if category == 'add':
            # Four slots can encode an explicitly tagged base + one further
            # typed pair. More pairs need a different contract.
            short_issues = conditions(i+1)
            if not short_issues:
                reductions['addOnePairWidth4'] += 1
                counts['width4AddPair'][a['field'] + '/' + b['field']] += 1
                local['addOnePairWidth4'] += 1
            for why in short_issues:
                counts['firstPairObstacles'][why] += 1
        else:
            # One target plus two property/value pairs needs five slots.
            if not issues:
                counts['orderedEditSlots'][1 + 2*len(block)] += 1
        counts['runsByOldArity'][category + '/' + str(sum(len(t['args']) for t in block))] += 1
    for name, amount in reductions.items():
        counts['possibleFewerCalls'][name] += amount
        counts['possiblePrograms'][name] += 1


def audit():
    assert sys.byteorder == 'little'
    schedule = read(SCHEDULE, PIN)
    assert schedule['stage'] == 'blend86' and schedule['rows'] == 217041
    product = read(LOG / 'product38/menu.json', schedule['menu'])
    classes = read(LOG / 'coverage/classes.json')
    constants = product['constants']
    templates = {op['op']: [s['key'] for s in op['slots']] for op in product['operations']}
    assert len(constants) == 239 and max(map(len, templates.values())) == 4
    earlier = RUNS / 'openings86-earlier/scene.jsonl'
    opening_hash = read(RUNS / 'mass38/openings86-earlier/input4.json')['accepted']
    assert digest(earlier) == opening_hash
    with earlier.open('rb') as stream:
        openings = list(map(json.loads, stream))
    counts, sources = defaultdict(Counter), {}
    for source, info in schedule['sources'].items():
        folder = RUNS / source
        meta = read(folder / 'input4.json', info.get('metadata'))
        menu = meta['menu']
        assert menu['dataset'] == classes['dataset']
        assert meta['trace'] == info['trace'] and meta['rows'] == info['rows']
        assert len(constants) == menu['constants']
        for i, label in enumerate(menu['ops']):
            if label:
                assert templates[label] == menu['slots'][i], label
        log = folder / 'input4.jsonl'
        assert digest(log) == info['trace']
        evidence = dict(rows=info['rows'], trace=info['trace'])
        sources[source] = evidence
        if not info['rows']:
            assert not log.stat().st_size
            continue
        pack = folder / 'input4.npz'
        evidence['packed'] = digest(pack)
        if 'packed' in info:
            assert info['packed'] == evidence['packed']
        if info.get('weights'):
            data = (LOG / info['weightFile']).read_bytes()
            assert sha(data) == info['weights'] and len(data) == info['rows']*4
            assert all(n > 0 for n in memoryview(data).cast('f'))
        g = Graph(arrays(pack), classes['classes'], constants)
        assert len(g.lens) == len(g.memory) == info['rows']
        scenes = attached(source, info, meta, folder)
        local = Counter()
        with log.open('rb') as f:
            for (i, calls), line in zip(programs(g, menu), f, strict=True):
                trace = json.loads(line)
                context = trace.get('context', trace)
                assert context['condition'] == 'input4' and context['world'] == g.memory[i]
                scene = next(scenes) if 'accepted' in info else None
                if 'replaced' in trace:
                    origin = trace['replaced']
                    assert origin['source'] == info['original'] and origin['row'] == i
                    scene = openings[origin['orderedIndex']]
                    assert scene['split'] == 'train'
                    local['replayedOpening'] += 1
                quality = checked_input(scene, trace, [c['op'] for c in calls])
                observe(g, calls, quality, bool(context['history']), counts, local)
        assert next(scenes, None) is None
        assert local['replayedOpening'] == info.get('replacements', 0)
        evidence['counts'] = local
        del g
    assert counts['operations'] == Counter({short(k): v for k, v in schedule['operations'].items()})
    assert sum(counts['inputs'].values()) == counts['programs'].total() == schedule['rows']
    assert counts['operations']['STOP'] == schedule['rows']
    affected = counts['affectedPrograms'].total()
    edits = counts['editMapping'].total()
    adds = counts['addMapping'].total()
    assert edits == sum(counts['operations'][op] for op in EDIT)
    assert adds == sum(counts['operations'][op] for op in ADD)
    assert edits == counts['arguments']['rename.target'] + counts['arguments']['scale.target'] + counts['arguments']['set.target']
    # Keep the common programs compact in the report. Every original operation
    # and typed argument pattern is counted, even in the low-frequency tail.
    programs_all = counts.pop('programs')
    report = dict(
        stage='blend86', schedule=PIN, menu=schedule['menu'], openings=opening_hash,
        implementation=digest(Path(__file__)), inputs=sources, rows=schedule['rows'],
        supervisedDecisions=counts['operations'].total(), supervisedArguments=counts['arguments'].total(),
        maskedCalls=counts['maskedOperations'].total(), affectedPrograms=affected, editCalls=edits,
        addCalls=adds, currentWidth=4, existingOperations=len(templates),
        distinctPrograms=len(programs_all), commonPrograms=programs_all.most_common(60),
        tailPrograms=sum(n for k, n in programs_all.most_common()[60:]),
        protected={op:counts['operations'][op] for op in sorted(PROTECTED)},
        separateContext={op:counts['operations'][op] for op in sorted(CONTEXT)},
        notes=[
            'Assigned rows once before weighting. Counts use supervised calls only. No model or executor ran.',
            'Ordered means a matching assigned source scene contains sourceOrder. Earlier packs can still contain syntax wires.',
            'An edit is set, rename or scale. An add is node or shape. Other operations stay separate.',
            'Map set with its typed property. Rename supplies label. Scale preserves its relative direction and does not select an absolute size.',
            'A name and an automatically named shape are different constructors. The model must select which argument is present.',
            'Only complete programs contribute to run estimates. Runs are disjoint consecutive writes on the identical packed object pointer.',
            'IdentityOnly is an upper bound. ExplicitCoreOrdered additionally requires assigned order, source links, changed receipts, distinct core fields and no pointer to an eliminated intermediate.',
            'Typed evidence is not proof of semantic equivalence. Catalog values need no source link. Dynamic values must point at a current syntax wire or typed evidence.',
            'Width4AddPair allows at most one pair after a tagged constructor. It needs optional-argument representation and a new executor contract.',
            'Two edits require five generic slots. Do not replace multiple explicit choices with an inferred list.',
            'Estimates overlap. None of these candidates has passed equivalence replay. No reduction or speedup is credited.'
        ], counts=dict(counts))
    return report


if __name__ == '__main__':
    if not __debug__:
        sys.exit('Enable Python assertions.')
    print(json.dumps(audit(), sort_keys=True, indent=2))

