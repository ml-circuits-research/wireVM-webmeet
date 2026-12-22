"""Emit training-only factor tables for one complete archived input4 schedule."""
import argparse
from collections import Counter, defaultdict
from contextlib import contextmanager, ExitStack
import csv
import gzip
import io
import itertools
import json
from pathlib import Path
import sys

from evidence import BUILDERS, CONTEXT, FORMS, READS, UNKNOWN
from packs import PINS, Sources, digest

NA = '-'
# Equivalence of writer metadata labels only. Unlisted tags retain their exact spelling.
WRITERS = {'claude-opus-5-5': 'opus', 'Claude Code Opus': 'opus', 'claude-code-opus': 'opus',
           'claude-haiku-5-5': 'haiku', 'claude-sonnet-5-5': 'sonnet', 'gpt-6.2-sol': 'sol',
           'gpt-6.1-terra': 'terra', 'gpt-6-luna': 'luna'}
PROFILE = {'tool.profile-infer', 'tool.profile-observe', 'tool.profile-retract'}
AUX = {'tool.knowledge-find', 'tool.dialog-owner', 'tool.dialog-resolve', 'tool.dialog-pending',
       'tool.dialog-pick', 'tool.frame-find', 'tool.frame-lookup', 'tool.profile-close'}
STATE = 'board nodes edges groups bars selected pending openQuestions sharedLabel sharedColour sharedShape sharedSize'.split()
SENTENCE = 'frame forms clauses ellipses negations coordinations relations turnEvidence'.split()
CELL = 'goal references value frame board selected goals owners'.split()
METRICS = 'occurrences rows distinctParents rowsWithoutParent writerLabels writerGroups rowsWithoutWriter weightedOccurrences'.split()
BASIC = {'set.colour': ('absoluteColour',), 'set.shape': ('absoluteShape',),
         'set.size': ('absoluteSize',), 'scale': ('grow', 'shrink'),
         'rename': ('newName',), 'node': ('newName',), 'arrow': ('directedPair',)}
DESCRIPTIONS = ('name', 'colour', 'shape', 'fromStart', 'fromEnd', 'focus', 'pronoun',
                'sideUnspecified', 'rankUnspecified', 'relative')
FORMS_GRID = (*FORMS, 'mixed', 'ellipsis')


@contextmanager
def table(path, columns):
    if path.suffix == '.gz':
        with path.open('xb') as raw, gzip.GzipFile(filename='', mode='wb', fileobj=raw,
                                                  compresslevel=2, mtime=0) as compressed, \
                io.TextIOWrapper(compressed, encoding='utf-8', newline='') as handle:
            writer = csv.writer(handle, delimiter='\t', lineterminator='\n')
            writer.writerow(columns)
            yield writer.writerow
    else:
        with path.open('x', encoding='utf-8', newline='') as handle:
            writer = csv.writer(handle, delimiter='\t', lineterminator='\n')
            writer.writerow(columns)
            yield writer.writerow


def save(path, obj):
    with path.open('x', encoding='utf-8') as f:
        json.dump(obj, f, indent=2, sort_keys=True, ensure_ascii=False)
        f.write('\n')


class Count:
    __slots__ = ('n', 'rows', 'last', 'families', 'writers', 'noparent', 'nowriter', 'weight')

    def __init__(self):
        self.n = self.rows = self.last = self.noparent = self.nowriter = 0
        self.families, self.writers = set(), set()
        self.weight = 0.

    def add(self, serial, family, writer, weight):
        self.n += 1
        self.weight += weight
        if self.last == serial:
            return
        self.last = serial
        self.rows += 1
        if family:
            self.families.add(family)
        else:
            self.noparent += 1
        if writer:
            self.writers.add(writer)
        else:
            self.nowriter += 1

    def result(self):
        return (self.n, self.rows, len(self.families), self.noparent, len(self.writers),
                len({WRITERS.get(w, w) for w in self.writers}), self.nowriter, format(self.weight, '.12g'))


def name(c):
    return 'set.' + c['field'] if c['op'] == 'set' else c['op']


def value(g, c):
    op, args = c['op'], c['args']
    if op == 'scale':
        d = g.constant(args['direction'])
        return d if d in ('grow', 'shrink') else UNKNOWN
    if name(c) in BASIC:
        return BASIC[name(c)][0]
    if op == 'set':
        return 'property.' + c['field']
    if op == 'shape':
        return 'constructorShape'
    if op == 'tool.knowledge-get':
        return g.constant(args['field'])
    if op in PROFILE:
        return 'profileEvidence'
    if op == 'tool.profile-ask':
        return 'question'
    return '+'.join(k for k in args if k not in c['targets']) or NA


def logical_goals(active):
    """An explicit proxy, with all underlying operations retained separately."""
    goals, replies, evidence = [], [], []
    for c in active:
        op = c['op']
        if op in BUILDERS or op in AUX:
            continue
        if op in PROFILE:
            evidence.append(c)
        elif op == 'tool.profile-ask':
            replies.append(c)
        elif op == 'tool.dialog-reply':
            continue
        else:
            goals.append(c)
    if evidence or replies:
        goals.append((evidence or replies)[0])
    return sorted(goals, key=lambda c: c['index'])


def writes(c):
    op = c['op']
    return c['owner'] == 'diagram' and op not in BUILDERS | READS | CONTEXT


def control(g, calls, goals, status):
    if any(writes(c) for c in calls):
        return 'editorWrite'
    if not all(c['keep'] for c in calls):
        return 'masked'
    if status == 'changed':
        return 'unexpectedChange'
    if not calls:
        return 'stopOnly'
    if any(c['op'] in READS for c in calls):
        return 'drawingRead'
    if any(c['op'] in CONTEXT for c in calls):
        return 'selectionOrClarification'
    if goals:
        return 'otherTask'
    if any(c['op'] == 'tool.dialog-reply' and
           g.constant(c['args']['choice']) == 'speech.ack' for c in calls):
        return 'acknowledgement'
    return 'responseOrHelperOnly'


def figure(syn):
    if syn['ellipses']:
        return 'ellipsis'
    return syn['frame'].split('+')[0]


def references(c):
    return '+'.join(k + '=' + r['description'] for k, r in c['targets'].items()) or NA


def subjects(g, c):
    # Only pre-existing pointers are directly comparable across endpoint relabels.
    return {p for t in c['targets'].values() if g.base <= (p := t.get('sourceObject', t['p'])) < g.world}


def carriers(g, c):
    return ','.join(k + '=' + (g.kind(p) or UNKNOWN) + '@' + g.scope(p)
                    for k, p in c['args'].items()) or NA


def projected(c, val, frame, state, n):
    key = name(c)
    if key not in BASIC:
        return
    roles = ('from', 'to') if key == 'arrow' else (NA,) if key == 'node' else ('target',)
    for role in roles:
        slot = c['targets'].get(role, {})
        d = slot.get('description', NA if role == NA else UNKNOWN)
        if slot.get('route') == 'guessedLookup':
            d = 'guessed'
        yield (key, role, d, val, frame, state['board'], 'one' if n == 1 else 'multiple')


def grid():
    # A comparison surface, not a grammar or a claim that every cell is attainable.
    for k, vals in BASIC.items():
        roles = ('from', 'to') if k == 'arrow' else (NA,) if k == 'node' else ('target',)
        refs = (NA,) if k == 'node' else DESCRIPTIONS
        boards = ('multipleNodes', 'withEdges') if k != 'node' else (
            'empty', 'singleNode', 'multipleNodes', 'withEdges')
        yield from itertools.product((k,), roles, refs, vals, FORMS_GRID, boards, ('one', 'multiple'))


def classify(q):
    if not q.n:
        return 'unobserved'
    if not q.families:
        return 'noParentMetadata'
    if not q.writers:
        return 'noWriterMetadata'
    return 'observed'


def twin_report(folder, controls):
    # The control may follow the edit. The compact goal table avoids holding all
    # boards and literals in memory. Family alone never identifies a twin.
    counts = defaultdict(Counter)
    totals = Counter()
    with gzip.open(folder/'goals.tsv.gz', 'rt', encoding='utf-8', newline='') as f:
        for row in csv.DictReader(f, delimiter='\t'):
            if row['write'] != '1':
                continue
            cell = tuple(row[t] for t in CELL)
            bucket = counts[cell]
            bucket['writes'] += 1
            key = row['parent'], row['before']
            if UNKNOWN in key:
                bucket['unknownParentOrWorld'] += 1
            elif key in controls:
                bucket['sameParentAndWorld'] += 1
                found = controls[key]
                if row['inventory'] == UNKNOWN:
                    bucket['unknownInventory'] += 1
                elif row['inventory'] in found:
                    bucket['sameLiteralMultiset'] += 1
                elif UNKNOWN in found:
                    bucket['unknownInventory'] += 1
                else:
                    bucket['differentLiteralMultiset'] += 1
            else:
                bucket['noLinkedControl'] += 1
    keys = ('writes', 'unknownParentOrWorld', 'noLinkedControl', 'sameParentAndWorld',
            'sameLiteralMultiset', 'differentLiteralMultiset', 'unknownInventory')
    with table(folder/'twins.tsv.gz', [*CELL, *keys]) as put:
        for key, cnt in sorted(counts.items()):
            assert cnt['writes'] == sum(cnt[k] for k in keys[1:4])
            assert cnt['sameParentAndWorld'] == sum(cnt[k] for k in keys[4:])
            totals.update(cnt)
            put([*key, *(cnt[k] for k in keys)])
    return totals


def audit(sources, folder):
    cells, projection, marginals = (defaultdict(Count) for _ in range(3))
    rowstats = defaultdict(Count)
    controls = defaultdict(set)
    raw, goal_counts, lookup, frames = (Counter() for _ in range(4))
    writer_tags = Counter()
    serial = edit_count = 0
    base = ['source', 'index']
    with ExitStack() as stack:
        def out(name_, cols):
            return stack.enter_context(table(folder/(name_+'.tsv.gz'), [*base, *cols]))
        row = out('rows', ['id', 'parent', 'writer', 'writerGroup', 'weight', 'episode', 'unit',
                           'goals', 'owners', 'actions', 'masked', 'class', 'sceneEffect', 'historyWires',
                           'historyTurns', 'lastSpeaker', *STATE, *SENTENCE, 'supervisedProgram'])
        goal = out('goals', ['call', 'owner', 'write', *CELL, 'priorGoalSubject', 'receipt', 'argumentCarriers',
                             'parent', 'before', 'inventory'])
        targets = out('targets', ['call', 'operation', 'role', 'pointer', 'pointerType', 'origin', 'route',
                                  'basis', 'description', 'focusedAtEntry', 'parentPointer'])
        finds = out('lookups', ['call', 'supervised', 'status', 'matches', 'guessed', 'basis', 'description'])
        for key, i, trace, ctx, calls, weight, g, state, syn in sources.rows():
            serial += 1
            p = trace.get('parent') or ''
            w = trace.get('writer') or ''
            assert isinstance(p, str) and isinstance(w, str)
            identity = (serial, p, w, weight)
            writer_tags[w or UNKNOWN] += 1
            group = WRITERS.get(w, w) or UNKNOWN
            active = [c for c in calls if c['keep']]
            selected = logical_goals(active)
            n = len(selected)
            owners = '+'.join(sorted({c['owner'] for c in selected})) or NA
            before = trace.get('before') or UNKNOWN
            after = trace.get('after') or UNKNOWN
            effect = UNKNOWN if UNKNOWN in (before, after) else 'equal' if before == after else 'changed'
            category = control(g, calls, selected, effect)
            inventory = syn['inventory'].hex() if syn['inventory'] else UNKNOWN
            if category in ('acknowledgement', 'stopOnly') and effect == 'equal' and p:
                controls[p, before].add(inventory)
                raw['eligibleControls'] += 1
            raw[category] += 1
            frames[syn['frame']] += 1
            chunk = trace.get('circuit91') or {}
            speakers = ctx.get('turns') or []
            mask = len(calls) - len(active)
            program = ' '.join(c['op'] for c in active) or 'STOP'
            row([key, i, trace.get('id') or UNKNOWN, p or UNKNOWN, w or UNKNOWN, group, weight,
                 chunk.get('episode', NA), chunk.get('unit', NA), n, owners, len(active), mask, category,
                 effect, ctx['history'], len(speakers), speakers[-1] if speakers else NA,
                 *(state[k] for k in STATE), *(syn[k] for k in SENTENCE), program])
            for dim, x in (('source', key), ('control', category), ('ownerSet', owners), ('goalCount', n),
                           ('ownersByCount', f'{owners}/{n}'), ('writerGroup', group),
                           ('view', 'component' if chunk else 'whole'), ('sceneEffect', effect),
                           ('program', 'masked' if mask else 'complete'), ('turnEvidence', syn['turnEvidence']),
                           ('form', syn['frame']), ('board', state['board'])):
                rowstats[dim, str(x)].add(*identity)
            for c in calls:
                if 'lookup' in c:
                    ev = c['lookup']
                    basis = ev.get('basis', UNKNOWN)
                    desc = ev.get('description', UNKNOWN)
                    finds([key, i, c['index'], int(c['keep']), ev['status'], len(ev.get('matches', ())),
                           int(ev.get('guessed', False)), basis, desc])
                    if c['keep']:
                        lookup[ev['status'] + '/' + desc] += 1
                if c['keep']:
                    marginals['operation', c['op'], c['owner']].add(*identity)
            previous = None
            for c in selected:
                kind, val, refs = name(c), value(g, c), references(c)
                if c['op'] in PROFILE:
                    kind = 'profile.response'
                is_edit = writes(c)
                edit_count += is_edit
                current = subjects(g, c)
                link = (NA if previous is None else UNKNOWN if not previous or not current
                        else 'shared' if previous & current else 'disjoint')
                previous = current
                goal_counts[kind] += 1
                cell = (kind, refs, val, syn['frame'], state['board'], state['selected'], n, owners)
                cells[cell].add(*identity)
                goal([key, i, c['index'], c['owner'], int(is_edit), *cell, link, c['receipt'],
                      carriers(g, c), p or UNKNOWN, before, inventory])
                for k, v in c['targets'].items():
                    targets([key, i, c['index'], c['op'], k, v['p'], v['kind'], v['origin'],
                             v['route'], v['basis'], v['description'], int(v['startedFocused']),
                             v.get('sourceObject', NA)])
                    marginals['reference.'+k, kind, v['description']].add(*identity)
                    marginals['route.'+k, kind, v['route']].add(*identity)
                for dim, x in (('goal', kind), ('ownerSet', owners), ('number', n), ('frame', syn['frame']),
                               ('value', val), ('board', state['board']), ('focus', state['selected']),
                               ('priorSpeaker', speakers[-1] if speakers else NA), ('priorGoalSubject', link),
                               ('view', 'component' if chunk else 'whole'), ('source', key)):
                    marginals[dim, kind, str(x)].add(*identity)
                for pr in projected(c, val, figure(syn), state, n):
                    projection[pr].add(*identity)
    assert serial == sources.s['rows']
    assert sum(cnt.n for cnt in cells.values()) == goal_counts.total()
    assert lookup.total() == sources.operations['tool.draw-find']
    assert sum(cnt.n for (d, _, _), cnt in marginals.items() if d == 'operation') == sources.operations.total() - serial
    with table(folder/'operations.tsv', ['operation', 'owner', 'supervised', 'masked']) as put:
        for op, info in sorted(sources.ops.items()):
            put([op, info['owner'] or 'unassigned', sources.operations[op], sources.masked[op]])
    with table(folder/'writers.tsv', ['writerLabel', 'writerGroup', 'rows']) as put:
        for w, n in sorted(writer_tags.items()):
            put([w, WRITERS.get(w, w), n])
    for filename, header, mapping in [('cells.tsv.gz', CELL, cells),
                                      ('marginals.tsv.gz', ['axis', 'goalOrOp', 'category'], marginals),
                                      ('programs.tsv', ['axis', 'category'], rowstats)]:
        with table(folder/filename, [*header, *METRICS]) as put:
            for k, cnt in sorted(mapping.items()):
                put([*k, *cnt.result()])
    missing = Counter()
    with table(folder/'coverage.tsv.gz', ['goal', 'role', 'description', 'value', 'frame', 'board',
                                          'arity', 'scope', 'observation', *METRICS]) as put:
        comparison = set(grid())
        for k in sorted(comparison | set(projection)):
            if k[2] == 'pronoun':
                missing['comparison/unmeasured'] += 1
                put([*k, 'comparison', 'unmeasured', *([''] * len(METRICS))])
                continue
            cnt = projection[k]
            scope = 'comparison' if k in comparison else 'otherObserved'
            observation = classify(cnt)
            missing[scope+'/'+observation] += 1
            put([*k, scope, observation, *cnt.result()])
    twins = twin_report(folder, controls)
    assert twins['writes'] == edit_count
    save(folder/'sources.json', sources.register())
    save(folder/'packs.json', sources.packs)
    report = dict(stage=sources.stage, schedule=PINS[sources.stage], modelParent=sources.s['parents'],
                  rows=serial, goals=goal_counts, lookup=lookup, rowClasses=raw, frames=frames,
                  decisions=sources.operations.total(), masked=sources.masked.total(),
                  weightedPacksOnly=sources.weighted, linkedEndpointLookups=sources.transfers,
                  componentRows=sources.episodes.total(), componentEpisodes=len(sources.episodes),
                  cells=len(cells), coverage=missing, twinEvidence=twins,
                  unavailable=['Confirmed pronoun vs other focus reference',
                               'Counting direction for rank or side receipts without reverse',
                               'Independent semantic intent count', 'Proven equivalence of remark twins'],
                  outputs={path.name: digest(path) for path in sorted(folder.iterdir()) if path.is_file()})
    save(folder/'report.json', report)
    print(json.dumps({k: report[k] for k in ('stage', 'rows', 'decisions', 'masked', 'coverage',
                                              'linkedEndpointLookups', 'componentRows', 'twinEvidence')},
                     sort_keys=True))


if __name__ == '__main__':
    if not __debug__ or sys.byteorder != 'little':
        sys.exit('Use standard Python on a little-endian machine with assertions enabled.')
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--stage', choices=tuple(PINS), required=True)
    cli.add_argument('--out', required=True, type=Path)
    args = cli.parse_args()
    archive = Sources(args.stage)
    args.out.mkdir(parents=True, exist_ok=False)
    audit(archive, args.out)
