"""Pair only supervised, traceable non-drawing conversations with existing train boards."""
from argparse import ArgumentParser
from collections import Counter, defaultdict
import csv
from contextlib import contextmanager
import gzip
from hashlib import sha256
import heapq
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'factors94'))
from packs import LOG, PINS, ROOT, RUNS, Sources, digest

DATA = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
SCHEDULE = PINS['blend86']
PREFIX = 'trunk59/s1/bound54-mass38-'
DONORS = ('drawPlans38', *(f'pairs39-{i:02d}' for i in range(8)))
OPS = ('tool.profile-', 'tool.knowledge-')


def compact(obj):
    return json.dumps(obj, separators=(',', ':'), ensure_ascii=False, allow_nan=False)


def fingerprint(obj):
    return sha256(compact(obj).encode()).hexdigest()


def raw(s):
    return sha256(s.encode()).hexdigest()


def save(file, obj):
    with file.open('x', encoding='utf8') as out:
        json.dump(obj, out, ensure_ascii=False, indent=2, sort_keys=True, allow_nan=False)
        out.write('\n')


@contextmanager
def output(file):
    with file.open('xb') as stream:
        with gzip.GzipFile(filename='', mode='wb', fileobj=stream, mtime=0, compresslevel=3) as data:
            yield lambda obj: data.write((compact(obj) + '\n').encode())


def lines(file):
    with (gzip.open(file, 'rb') if file.suffix == '.gz' else file.open('rb')) as stream:
        yield from map(json.loads, stream)


def goal(ops):
    return '+'.join(sorted({'knowledge' if op.startswith('tool.knowledge-') else 'profile' for op in ops}))


def context_origin(key):
    if key.startswith('openings86/paired/'):
        return 'corrected-opening'
    if key.startswith('mass38/') and any(p in key for p in ('twins88-', 'interleave88-')):
        return 'ordered-scene'
    if key.startswith('live50/'):
        return 'response48'
    if 'conversationPlans38' in key:
        return 'conversationPlans38'
    if key == 'interrupted39':
        return 'earlier-drawing'
    return 'no-conversation-receipt'


def inputs(src):
    path = RUNS / 'factors94/blend86'
    report = src.load(path / 'report.json')
    assert report['schedule'] == SCHEDULE and report['rows'] == src.s['rows']
    rows = src.check(path / 'rows.tsv.gz', report['outputs']['rows.tsv.gz'])
    groups, boards = defaultdict(dict), defaultdict(dict)
    counts = Counter()
    with gzip.open(rows, 'rt', encoding='utf8') as f:
        for q in csv.DictReader(f, delimiter='\t'):
            key, index = q['source'], int(q['index'])
            assert index == counts[key]
            counts[key] += 1
            ops = q['supervisedProgram'].split()
            if key.removeprefix(PREFIX) in DONORS and key.startswith(PREFIX):
                to = boards
            elif ops and all(op.startswith(OPS) for op in ops):
                to = groups
            else:
                continue
            to[key][index] = dict(key=key, index=index, id=q['id'], parent=q['parent'],
                                  writer=q['writer'], writerGroup=q['writerGroup'],
                                  weight=float(q['weight']), masked=int(q['masked']), goals=int(q['goals']),
                                  historyTurns=int(q['historyTurns']), historyWires=int(q['historyWires']),
                                  actions=int(q['actions']), types=ops)
    assert dict(counts) == {k: v['rows'] for k, v in src.s['sources'].items() if v['rows']}
    for subset in [groups, boards]:
        for key, selected in subset.items():
            entry = src.s['sources'][key]
            meta = src.load(RUNS / key / 'input4.json', entry.get('metadata'))
            assert meta['trace'] == entry['trace'] and meta['rows'] == entry['rows']
            log = src.check(RUNS / key / 'input4.jsonl', entry['trace'])
            scales = None
            if 'weights' in entry:
                scales = memoryview(src.check(LOG / entry['weightFile'], entry['weights']).read_bytes()).cast('f')
            for i, t in enumerate(lines(log)):
                if i not in selected:
                    continue
                q = selected[i]
                assert q['weight'] == (float(scales[i]) if scales is not None else 1.)
                assert q['id'] == (t.get('id') or 'unknown') and q['parent'] == (t.get('parent') or 'unknown')
                q['trace'] = t
            assert all('trace' in q for q in selected.values())
    return groups, boards


def reference(q):
    return {k: v for k, v in q.items() if k != 'trace'}


class Skip(Exception):
    pass


def require(ok, reason):
    if not ok:
        raise Skip(reason)


def inspect_board(d, q):
    t = q['trace']
    require(d.get('split') == 'train' and d.get('status') == 'accepted', 'unverified-training-scene')
    require(q['parent'] != 'unknown' and d['parent'] == q['parent'], 'no-family')
    require(not q['masked'] and not d.get('pending') and not d.get('history') and not t['turns'],
            'non-initial-or-masked')
    scene, focus = d['scene'], d.get('focus') or ''
    require(fingerprint(scene) == t['before'] and fingerprint(d['syntax']) == t['input'], 'donor-trace-mismatch')
    objects = {o['id']: o for o in scene['objects']}
    require(len(objects) == len(scene['objects']) and (not focus or focus in objects), 'invalid-identity')
    nodes = {k: o for k, o in objects.items() if o['kind'] == 'node'}
    edges = [o for o in objects.values() if o['kind'] == 'edge']
    require(edges, 'no-edges')
    require(all(o['start'] in nodes and o['end'] in nodes for o in edges), 'unresolved-endpoints')
    require(all(o.get('label') for o in nodes.values()), 'unnamed-nodes')
    sizes = sorted({o['size'] for o in nodes.values()})
    require(len(sizes) > 1, 'equal-sizes')
    return dict(key=q['key'], index=q['index'], id=q['id'], parent=q['parent'], split='train',
                scene=scene, focus=focus, before=t['before'], geometry=fingerprint([scene, focus]),
                selection=objects[focus]['kind'] if focus else 'none', nodes=len(nodes),
                sizes=sizes, edges=len(edges), board='with-focus' if focus else 'without-focus')


def donors(src, groups, omitted, stats):
    result = defaultdict(list)
    seen = set()
    for key, rows in groups.items():
        matched = set()
        path = src.check(RUNS / key.removeprefix(PREFIX) / 'scene.jsonl')
        ids = {q['id']: q for q in rows.values()}
        assert len(ids) == len(rows)
        for d in lines(path):
            if d['id'] not in ids:
                continue
            q = ids[d['id']]
            assert d['id'] not in matched
            matched.add(d['id'])
            try:
                b = inspect_board(d, q)
                require(b['geometry'] not in seen, 'repeated-world')
            except Skip as e:
                omitted(dict(kind='donor', reason=str(e), row=reference(q)))
                stats['donorOmissions'][str(e)] += 1
                continue
            seen.add(b['geometry'])
            result[b['parent']].append(b)
            stats['eligibleBoards'][b['board']] += 1
        for id_ in sorted(ids.keys() - matched):
            omitted(dict(kind='donor', reason='missing-board', row=reference(ids[id_])))
            stats['donorOmissions']['missing-board'] += 1
    assert result and set(stats['eligibleBoards']) == {'with-focus', 'without-focus'}
    return result


def corrected(src):
    src.load(LOG / 'openings86/comparison.json', src.s['orderedOpening'])
    file = src.check(DATA / 'openings86/replay.jsonl.gz')
    expected = src.load(DATA / 'openings86/replay.json')['raw']
    archive = gzip.decompress(file.read_bytes())
    assert sha256(archive).hexdigest() == expected
    records = [d for d in map(json.loads, archive.splitlines()) if d.get('replaces')]
    metadata = src.load(RUNS / 'mass38/openings86-earlier/input4.json')
    f = src.check(RUNS / 'openings86-earlier/scene.jsonl', metadata['accepted'])
    assert len(records) == metadata['rows'] == sum(v.get('replacements', 0) for v in src.s['sources'].values())
    for d, r in zip(records, lines(f), strict=True):
        assert d['accepted'] and d['id'] == r['id'] and d['row'] == r
    return records


def captured(t):
    return {k: t[k] for k in ['say', 'syntax', 'sourceOrder', 'calls', 'reply', 'replySyntax',
                              'expectedStart', 'afterDigest', 'citations'] if k in t}


def scene_doc(r, q, origin):
    t = q['trace']
    require(r['split'] == 'train' and r['parent'] == t['parent'] and r['id'] == t['id'], 'scene-identity')
    require(fingerprint(r['syntax']) == t['input'] and fingerprint(r['calls']) == t['labels'] and
            fingerprint(r['scene']) == t['before'] and r['afterDigest'] == t['after'], 'scene-trace')
    history = r['history']
    require(t['turns'] == len(history), 'scene-history')
    steps = []
    for s in [*history, r]:
        require(s['scene'] == r['scene'] and s.get('focus', '') == r.get('focus', ''), 'prior-world-change')
        require(s.get('sourceOrder') and s.get('reply') and s.get('replySyntax'), 'incomplete-ordered-turn')
        steps.append(dict(**captured(s), exchangeDigest=s['exchange']))
    doc = dict(id=r['id'], parent=r['parent'], origin=origin, initial=dict(scene=r['scene'], focus=r.get('focus', '')),
               openingAxis=r.get('openingAxis'), opening=r.get('opening'), initialQuestion=r.get('initialQuestion'),
               composeKnowledge=bool(r.get('composeKnowledge')), steps=steps)
    return prepare(doc, [(q, len(history))])


def legacy_doc(src, d, pairs, origin, proof):
    require(d['split'] == 'train' and d['accepted'] and not d['policyUsed'] and d['committed'] and d['reachable'],
            'not-accepted-train')
    require(d['reader'] == src.s['reader']['model'], 'different-reader')
    before = d['initial']
    require(before['index'] == 0 and not before['pending'] and not any(before['profile'].values()), 'unrestorable-start')
    if proof:
        require(d['parent'] not in proof['quarantine'], 'archived-quarantine')
    steps = []
    for i, turn in enumerate(d['turns']):
        require(turn['turn'] == i and turn['before'] == fingerprint(before), 'history-snapshot-gap')
        require(turn['after']['scene'] == before['scene'] and turn['after']['focus'] == before['focus'],
                'prior-world-change')
        require(turn.get('reply') and turn.get('replySyntax') and turn.get('exchange'), 'unverified-exchange')
        steps.append(dict(**captured(turn), exchangeDigest=fingerprint(turn['exchange']),
                          profileDigest=fingerprint(turn['after']['profile']),
                          profileSOPDigest=fingerprint(turn['after']['profileSOP']),
                          snapshotDigest=fingerprint(turn['after'])))
        before = turn['after']
    assignments = []
    for q in pairs:
        t = q['trace']
        i = t['turns']
        require(d['parent'] == t['parent'] and t['doc'] == d['id'] and t['id'] == f"{d['id']}#{i}", 'dialogue-identity')
        s = d['turns'][i]
        require(t['message'] == raw(s['say']) and t['input'] == raw(s['syntax']) and
                t['labels'] == fingerprint(s['calls']), 'dialogue-label-change')
        if not proof:
            require(t['before'] == s['before'] and t['after'] == fingerprint(s['after']), 'dialogue-state-change')
        assignments.append((q, i))
    doc = dict(id=d['id'], parent=d['parent'], origin=origin,
               initial=dict(scene=d['initial']['scene'], focus=d['initial']['focus']),
               initialDigest=fingerprint(d['initial']), openingAxis=d.get('axisFirst'), bankOrder=d.get('bankOrder'),
               interactive=bool(proof), steps=steps, composeKnowledge=False)
    return prepare(doc, assignments)


def prepare(doc, assignments):
    require(doc['parent'] and doc['parent'] != 'unknown', 'no-family')
    for step in doc['steps']:
        require(step['calls'] and all(call['type'].startswith(OPS) for call in step['calls']), 'has-non-target-action')
    rows = []
    for q, turn in sorted(assignments, key=lambda q: q[1]):
        require(not q['masked'], 'masked-source')
        calls = doc['steps'][turn]['calls']
        require(q['types'] == [call['type'] for call in calls], 'masked-or-mismatched-actions')
        t = q['trace']
        require(t['context']['condition'] == 'input4' and len(t['context']['turns']) == q['historyTurns'] and
                t['context']['history'] == q['historyWires'], 'missing-history')
        rows.append(dict(**reference(q), turn=turn, goal=goal(q['types']),
                         role='continuing' if q['historyTurns'] else 'initial', context=t['context'],
                         before=t['before'], after=t['after'], labels=t['labels'], replaced=t.get('replaced')))
    require(len(set(row['turn'] for row in rows)) == len(rows), 'repeated-turn')
    doc['rows'] = rows
    # This excludes even a verbatim copy published under a different batch ID.
    doc['dialogue'] = fingerprint([doc.get('initialQuestion'), [[s['say'], s['reply']] for s in doc['steps']]])
    return doc


def candidates(src, groups, reject):
    opening = corrected(src)
    for key, rows in groups.items():
        origin = context_origin(key)
        if origin == 'corrected-opening':
            for q in rows.values():
                j = q['trace'].get('replaced')
                if not j:
                    reject([q], 'not-corrected-opening')
                    continue
                pair = opening[j['orderedIndex']]
                assert pair['replaces'] == dict(source=j['source'], index=q['index']) and j['row'] == q['index']
                assert src.s['sources'][key]['original'] == j['source']
                try:
                    yield scene_doc(pair['row'], q, origin)
                except Skip as e:
                    reject([q], str(e))
        elif origin == 'ordered-scene':
            e = src.s['sources'][key]
            f = src.check(RUNS / Path(key).name.removeprefix('blend86-') / 'scene.jsonl', e['accepted'])
            blocked = set(src.load(RUNS / key / 'overlap.json', e['overlap'])['excludeParents'])
            n = 0
            for r in lines(f):
                if r['parent'] in blocked:
                    continue
                if n in rows:
                    try:
                        yield scene_doc(r, rows[n], origin)
                    except Skip as exc:
                        reject([rows[n]], str(exc))
                n += 1
            assert n == e['rows']
        elif origin in {'conversationPlans38', 'response48'}:
            group = Path(key).name.removeprefix('relabel54-conversationPlans38-').removeprefix('conversationPlans38-')
            if group == 'observeFast':
                group = 'observe'
            directory = DATA / origin / group
            summary = src.load(directory / 'summary.json')
            archive = src.check(directory / 'records.jsonl.gz', summary['archive'])
            proof = None
            if origin == 'response48':
                proof = src.load(LOG / 'response48/interactive.json')[group]
                assert proof['source'] == summary['archive'] and proof['trace'] == src.s['sources'][key]['trace']
            docs = defaultdict(list)
            for q in rows.values():
                docs[q['trace']['doc']].append(q)
            for d in lines(archive):
                if d['id'] not in docs:
                    continue
                pairs = docs.pop(d['id'])
                try:
                    yield legacy_doc(src, d, pairs, origin, proof)
                except Skip as exc:
                    reject(pairs, str(exc))
            for pairs in docs.values():
                reject(pairs, 'missing-dialogue')
        else:
            for q in rows.values():
                reject([q], 'masked-source' if q['masked'] else origin)


def board_sets(conversations, worlds):
    """Give large source families exclusive donor pools and share only within small-family components."""
    by_family = defaultdict(list)
    for d in conversations:
        by_family[d['parent']].append(d)
    assert not set(by_family).intersection(worlds)
    # Round down proportional quotas. Use the remaining donors for smaller families.
    large = {}
    for parent, docs in by_family.items():
        quota = (len(docs) * len(worlds)) // len(conversations)
        if quota:
            large[parent] = quota
    small = by_family.keys() - large.keys()
    assert not small or sum(large.values()) < len(worlds)
    # A stable shuffle avoids correlating a source batch with raw scene file order.
    donors = iter(sorted(worlds, key=lambda k: raw('contexts98/board/' + k)))
    plans = []
    for parent in sorted(large):
        plans.append(([parent], [next(donors) for _ in range(large[parent])]))
    spare = list(donors)
    if small:
        buckets = [(0, index, []) for index in range(min(len(small), len(spare)))]
        for p in sorted(small, key=lambda k: (-len(by_family[k]), k)):
            count, idx, families = heapq.heappop(buckets)
            families.append(p)
            heapq.heappush(buckets, (count + len(by_family[p]), idx, families))
        for _, idx, families in sorted(buckets):
            plans.append((families, spare[idx::len(buckets)]))
    else:
        for i, name in enumerate(spare):
            plans[i % len(plans)][1].append(name)
    for parents, donor_ids in plans:
        component = 'contexts98-' + fingerprint([sorted(parents), sorted(donor_ids)])
        choices = sorted((b for name in donor_ids for b in worlds[name]), key=lambda b: b['geometry'])
        docs = sorted((doc for k in parents for doc in by_family[k]), key=lambda d: d['dialogue'])
        for i, doc in enumerate(docs):
            yield doc, choices[i % len(choices)], component


def build(directory):
    if not __debug__:
        raise RuntimeError('Assertions required')
    src = Sources('blend86')
    src.check(Path(__file__).resolve())
    stats = defaultdict(Counter)
    groups, board_groups = inputs(src)
    directory.mkdir(exist_ok=False, parents=True)
    for key, rows in groups.items():
        stats['candidatePacks'][key] = len(rows)
        for q in rows.values():
            stats['candidateGoal'][goal(q['types'])] += 1
            stats['candidateMaskedCalls'][str(q['masked'])] += 1
    conversations = []
    identities, messages = set(), set()
    with output(directory / 'omitted.jsonl.gz') as omit:
        def reject(rows, reason):
            for q in rows:
                stats['omissions'][reason] += 1
                omit(dict(kind='dialogue', row=reference(q), reason=reason))

        worlds = donors(src, board_groups, omit, stats)
        for d in candidates(src, groups, reject):
            if d['id'] in identities or d['dialogue'] in messages:
                reject(d['rows'], 'repeated-conversation')
                continue
            conversations.append(d)
            identities.add(d['id'])
            messages.add(d['dialogue'])
    assert conversations
    registrations = defaultdict(lambda: dict(conversations=0, rows=0, visitors=set(), drawings=set()))
    allocated = set()
    with output(directory / 'assigned.jsonl.gz') as add:
        for i, (d, b, component) in enumerate(board_sets(conversations, worlds)):
            reg = registrations[component]
            reg['conversations'] += 1
            reg['rows'] += len(d['rows'])
            reg['visitors'].add(d['parent'])
            reg['drawings'].add(b['parent'])
            allocated.add(b['geometry'])
            for row in d['rows']:
                stats['assignedGoal'][row['goal']] += 1
                stats['assignedPacks'][row['key']] += 1
                stats['assignedRole'][row['role']] += 1
                stats['assignedBoard'][b['board']] += 1
                stats['assignedWeight'][str(row['weight'])] += 1
                stats['assignedOrigin'][d['origin']] += 1
                stats['assignedMaskedCalls'][str(row['masked'])] += 1
            add(dict(index=i, split='train', component=component, visitor=d, drawing=b))
    with output(directory / 'components.jsonl.gz') as add:
        for component, x in sorted(registrations.items()):
            add(dict(component=component, conversations=x['conversations'], rows=x['rows'],
                     visitors=sorted(x['visitors']), drawings=sorted(x['drawings']), split='train'))
    total = stats['assignedGoal'].total()
    assert stats['candidateGoal'].total() == total + stats['omissions'].total()
    assert stats['eligibleBoards'].total() + stats['donorOmissions'].total() == sum(map(len, board_groups.values()))
    save(directory / 'sources.json', src.register())
    files = ['assigned.jsonl.gz', 'components.jsonl.gz', 'omitted.jsonl.gz', 'sources.json']
    meta = dict(stage='contexts98', split='train', baseline=SCHEDULE, reader=src.s['reader'],
                assignedRows=total, conversations=len(conversations), steps=sum(len(d['steps']) for d in conversations),
                donorFamilies=len(worlds), usedBoards=len(allocated), components=len(registrations),
                omittedRows=stats['omissions'].total(), preflight=stats,
                outputs={f: digest(directory / f) for f in files})
    save(directory / 'manifest.json', meta)
    print(compact({k: v for k, v in meta.items() if k not in {'preflight', 'outputs'}}))
    print(compact({k: v for k, v in stats.items() if not k.endswith('Packs')}))


if __name__ == '__main__':
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('--out', type=Path, required=True)
    build(cli.parse_args().out)
