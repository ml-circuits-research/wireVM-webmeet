"""Validate the complete clauses99 archive and extract family-split supervision."""
import argparse
from collections import Counter, defaultdict
from contextlib import ExitStack
import gzip
from hashlib import file_digest, sha256
from itertools import accumulate
import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from pairs96.collect import (blend, checked, control as original_control, control_hash as original_control_hash,
                             document, line,
                             logs, read, root, runs, sha)

source = blend.data / 'clauses99'
control = logs / 'pairs96/schedule.json'
control_hash = '47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc'
archive = source / 'replay'
campaign = 'opusclauses99'
owner = blend.data / 'backward31/subscription' / campaign
folder = logs / 'clauses99'
selection = folder / 'collection.json'
work = runs / 'clauses99'
lanes = ('whole', 'pieces')
shards = [f'clauses99-{lane}-{i}' for lane in lanes for i in range(5)]
original = 'dd9fecc5d389b53f9411fa6853c000af16976dcdd689b7b52094768fe1e84af9'
encoded = blend.encoded


def digest(path):
    with path.open('rb') as stream:
        return file_digest(stream, 'sha256').hexdigest()


def implementation():
    files = ('clauses99/collect.py', 'pairs96/collect.py', 'openings86/blend.py',
             'author38/result.mjs', 'author38/recover.mjs')
    return {'tools/simulation/' + k: digest(here.parent / k) for k in files}


def fold(parent):
    return 'development' if int(sha(parent.encode())[:8], 16) % 5 == 0 else 'train'


def shard(parent, lane):
    # The same training family goes to the same shard number in both lanes.
    return f'clauses99-{lane}-{int(sha(parent.encode())[:8], 16) // 5 % 5}'


def verify_files(base, files):
    for name, token in files.items():
        assert digest(base / name) == token, (base, name)


def themes(roster):
    locks = roster['locks']
    assert locks['schedules']['blend86'] == original_control_hash
    prior = set()
    for name, pin in locks['schedules'].items():
        path = logs / name / 'schedule.json'
        assert digest(path) == pin
        schedule = read(path)
        prior.update(schedule.get('excludedParents', []))
        prior.update(schedule.get('blend', {}).get('split', {}).get('developmentParents', []))
    for key, pin in locks['packs'].items():
        path = runs / key / 'overlap.json'
        assert digest(path) == pin
        prior.update(read(path).get('excludeParents', []))
    split = logs / 'find39/split.json'
    assert digest(split) == locks['find39']
    prior.update(read(split)['development'])
    assert sorted(prior) == locks['excludedParents']
    assert set(read(logs / 'pairs96/collection.json')['excludedParents']) <= prior
    eligible = {}
    n = 0
    for name, token in roster['themeSources'].items():
        path = blend.data / 'connections86/themes' / (name + '.jsonl')
        assert digest(path) == token
        for row in blend.lines(path):
            parent = f'connections86-{name}-{n}'
            if parent not in prior:
                eligible[parent] = row
            n += 1
    assert list(eligible) == roster['eligible'] and len(eligible) == 299
    return eligible, prior


def metadata():
    assert digest(control) == control_hash and digest(source / 'manifest.json') == original
    assert digest(original_control) == original_control_hash == read(control)['control']
    manifest, allocation = read(source / 'manifest.json'), read(source / 'allocation.json')
    assert manifest['stage'] == 'clauses99' and manifest['split'] == allocation['split'] == 'train'
    assert not manifest['preview'] and not allocation['preview']
    verify_files(source, manifest['files'])
    verify_files(here, manifest['own'])
    for name, token in manifest['dependencies'].items():
        path = blend.data / 'lookup41/plans45.jsonl.gz' if name == 'lookup41' else here.parent / 'pairs96' / name
        assert digest(path) == token, name
    assert allocation['count'] == 10000 and allocation['packets'] == 100 and allocation['steps'] == 25000
    assert allocation['roster'] == manifest['files']['roster.json']
    eligible, prior = themes(read(source / 'roster.json'))
    assigned = list(blend.lines(source / 'assignments.jsonl'))
    order = list(blend.lines(source / 'order.jsonl'))
    inputs = list(blend.lines(owner / 'inputs.jsonl'))
    assert len(assigned) == 10000 and len(order) == len(inputs) == 100
    registry = read(owner / 'allocation.json')
    assert registry == dict(campaign=campaign, writer='opus', split='train', inputs=encoded(inputs),
                            plans=allocation['sha256'], index=encoded(assigned), order=encoded(order),
                            n=len(assigned), script=digest(here / 'assign.mjs'))
    for i, (job, packet) in enumerate(zip(order, inputs, strict=True)):
        assert job == dict(campaign=campaign, part=i, request=encoded(packet)) and packet['i'] == i
        group = assigned[i*100:(i+1)*100]
        assert [a['id'] for a in group] == packet['ids'] and len({a['family'] for a in group}) == 100
    return eligible, prior, assigned, inputs, registry


def plans(eligible, assigned, registry):
    lock = sha256()
    programs, arguments, parents = set(), set(), set()
    lengths, actions = Counter(), Counter()
    with gzip.open(source / 'plans.jsonl.gz') as lines, gzip.open(source / 'choices.jsonl.gz') as choices:
        for index, (raw, choice, assignment) in enumerate(zip(lines, choices, assigned, strict=True)):
            lock.update(raw)
            p, c = json.loads(raw), json.loads(choice)
            family, part = p['family'], index // 100
            assert p['id'] == f'clauses99-{index:05d}' and p['zone'] == 'clauses99' and p['split'] == 'train'
            assert assignment == dict(id=p['id'], key=p['key'], family=family, campaign=campaign, part=part)
            assert all(c[k] == p[k] for k in ('id', 'family', 'seed', 'arguments', 'key'))
            assert c['index'] == index and c['packet'] == part
            assert p['seed'] == encoded(['clauses99', index, family, c['attempt']])
            assert c['state'] == encoded([p['scene'], p['focus']])
            assert p['context']['topic'] == eligible[family]['setting']
            names = set(eligible[family]['labels'])
            assert all(o['label'] in names for o in p['scene']['objects'] if o['kind'] == 'node')
            trail, = p['trail']
            assert len(p['steps']) == len(p['goals']) == len(trail['intents'])
            assert trail['calls'] == [a for t in p['steps'] for a in t['calls']]
            for kind in ('effect', 'focus'):
                assert trail[kind] == p['steps'][-1][kind]
            for goal, t, intent in zip(p['goals'], p['steps'], trail['intents'], strict=True):
                assert t['intents'] == [intent] and t['calls'] == intent['calls']
                assert intent['intent'] == {k: goal[k] for k in ('action', 'value') if k in goal}
                if goal['action'] in ('node', 'rename'):
                    assert goal['value'] in names
                actions[goal['action']] += 1
            assert p['key'] == p['program'] == encoded([p['scene'], p['focus'], [trail['calls']]])
            assert p['arguments'] == encoded([[a['type'], sorted(a['args'].items())] for a in trail['calls']])
            programs.add(p['key'])
            arguments.add(p['arguments'])
            parents.add(family)
            lengths[len(p['goals'])] += 1
            yield p
    assert lock.hexdigest() == registry['plans'] and parents == set(eligible)
    assert len(programs) == len(arguments) == len(assigned)
    assert lengths == {i: 2500 for i in (1, 2, 3, 4)} and len(actions) == 8 and set(actions.values()) == {3125}


def receipts(inputs, registry, first=0):
    # Use the same JSON number serialization and receipt-only recovery as the
    # writer. This child imports no runtime, language reader or model.
    code = """
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {recoverAnswer} from './tools/simulation/author38/recover.mjs'
for (const name of process.argv.slice(1)) {
  const raw=readFileSync(name)
  const receipt=JSON.parse(raw)
  const ok=receipt.code===0&&receipt.num_turns===1&&receipt.model?.includes('opus')
  const restored=ok?recoverAnswer(receipt,receipt.ids):{items:[],format:'invalid'}
  const sha=b=>createHash('sha256').update(b).digest('hex')
  console.log(JSON.stringify({...restored,sourceHash:sha(JSON.stringify(receipt)),file:sha(raw)}))
}
"""
    paths = [owner / f'part-{i}.jsonl' for i in range(first, first+len(inputs))]
    output = subprocess.check_output(['node', '--input-type=module', '-e', code, *paths], cwd=root)
    results = list(map(json.loads, output.splitlines()))
    for i, (restored, packet, path) in enumerate(zip(results, inputs, paths, strict=True), first):
        request = encoded(packet)
        claim = owner / f'sent-{i}.json'
        assert read(claim) == dict(campaign=campaign, group=i, i=i, packet=request, index=registry['index'])
        assert restored['file'] == digest(path)
        receipt = read(path)
        assert receipt['ids'] == packet['ids'] and receipt['request'] == encoded(packet['body'])
        assert receipt['provider'] == 'claude-code' and receipt['args'][receipt['args'].index('--model')+1] == 'opus'
        items = restored['items']
        assert not items or [item['key'] for item in items] == list(range(100))
        restored.update(writer=receipt.get('model') or campaign, request=request, claim=digest(claim))
    return results


def messages(restored):
    for result in restored:
        yield from ([q.get('say') for q in result['items']] if result['items'] else [None]*100)


def segments(say):
    return [s.strip() for s in say.split('|||')] if isinstance(say, str) else []


def overlap(assigned, restored, prior):
    visible, index = blend.public_messages()
    hits, excluded = [], set()
    for a, say in zip(assigned, messages(restored), strict=True):
        parent = a['family']
        assert parent not in prior
        parts = segments(say)
        for i, phrase in enumerate([' '.join(parts), *(parts if len(parts) > 1 else [])]):
            key = sha(blend.normalized(phrase).encode())
            if phrase and key in index:
                cases = sorted({f'{rel}#{row}.{pos}' for rel, row, pos, *_ in index[key]})
                hits.append(dict(id=a['id'], family=parent, part=i, hash=key, cases=cases))
                excluded.add(parent)
    return dict(files=visible, hits=hits, prior=sorted(prior), excludeParents=sorted(excluded))


def verify_turn(plan, step, trace, reading, previous, depth):
    row = trace['result']
    assert trace['verified'] and not trace.get('error')
    assert row['say'] and row['sourceOrder'] and row['syntax'] and row['reply'] and row['replySyntax']
    assert all(row[k] == reading[k] for k in ('say', 'sourceOrder', 'syntax'))
    assert row['calls'] == trace['calls'] and row['afterDigest'] == step['effect']
    assert row['expectedStart'] == trace['expectedStart']
    assert len(bytes.fromhex(row['exchange'])) == len(bytes.fromhex(row['expectedStart'])) == 32
    if previous:
        assert encoded(row['scene']) == previous['effect'] and row['focus'] == previous['focus']
    else:
        assert row['scene'] == plan['scene'] and row['focus'] == plan['focus']
    context = trace['context']
    assert context['condition'] == 'input4' and bool(context['history']) == bool(depth)
    assert context['turns'] == ['user', 'assistant'] * depth
    assert len(trace['targets']) == len(row['calls'])+1
    assert trace['targets'][-1][1] == 0 and all(n == -1 for n in trace['targets'][-1][2:])
    hints = [hint for intent in step['intents'] for hint in intent['hints']]
    assert hints == [q['expected'] for q in trace['queries']]
    queries = iter(trace['queries'])
    for i, (call, expected, receipt) in enumerate(zip(row['calls'], step['calls'], trace['receipts'], strict=True)):
        assert receipt['position'] == i+1 and not receipt.get('issue') and not receipt.get('resolution')
        assert receipt['type'] == call['type'] == expected['type'] and trace['targets'][i][1] > 0
        assert call['args'].keys() == expected['args'].keys()
        for k, value in call['args'].items():
            if (call['type'], k) not in (('tool.draw-find', 'query'), ('tool.draw-set', 'value')):
                assert value == expected['args'][k]
            assert value
        if call['type'] == 'tool.draw-find':
            q = next(queries)
            assert q['chosen'] == call['args']['query'] and q['via'] in ('phrase', 'equivalent')
            assert receipt['status'] == q['expected']['status'] == 'found'
            assert receipt['matches'] == q['expected']['objects']
        else:
            assert receipt['status'] == 'changed'
    assert next(queries, None) is None


def verify_record(plan, record, say):
    assert record['id'] == plan['id'] and record['parent'] == plan['family'] and record['program'] == plan['key']
    assert record.get('say') == say and record['goals'] == len(plan['goals'])
    parts = segments(say)
    whole, steps, flags = record['whole'], record['parts'], record['verified']
    if record.get('error'):
        assert not whole and not steps and not any(flags.values()) and 'reading' not in record
        return
    assert len(parts) == len(plan['steps']) == len(record['mentions'])
    assert all(parts) and not any(m['absent'] for m in record['mentions'])
    reading = record.get('reading')
    if reading:
        assert reading['say'] == ' '.join(parts) and reading['sourceOrder'] and reading['syntax']
    accepted = bool(whole.get('verified'))
    if accepted:
        verify_turn(plan, plan['trail'][0], whole, reading, None, 0)
    else:
        assert whole['error']
    if len(parts) == 1:
        assert not steps
        all_steps, cuts = accepted, [] if reading else None
    else:
        assert 0 < len(steps) <= len(parts)
        for i, trace in enumerate(steps):
            assert trace['index'] == i
            if not trace.get('verified'):
                assert trace['error'] and i == len(steps)-1
                break
            assert trace['reading']['say'] == parts[i]
            previous = plan['steps'][i-1] if i else None
            verify_turn(plan, plan['steps'][i], trace, trace['reading'], previous, i)
        all_steps = len(steps) == len(parts) and all(t.get('verified') for t in steps)
        cuts = None
        if all_steps and reading:
            orders = [t['reading']['sourceOrder'] for t in steps]
            if [e['value'] for r in orders for e in r] == [e['value'] for e in reading['sourceOrder']]:
                cuts = list(accumulate(map(len, orders)))[:-1]
    assert record.get('cuts') == cuts
    assert flags == dict(whole=accepted, pieces=all_steps, boundaries=all_steps and cuts is not None)


def records(plan_stream, restored, registry, reader, headers, first=0):
    tools = None
    for i, author in enumerate(restored, first):
        path = archive / f'part-{i}.json'
        data = archive / f'part-{i}.jsonl.gz'
        header = read(path)
        assert header['part'] == i and header['campaign'] == campaign and header['records'] == 100
        assert header['plans'] == registry['plans'] and header['reader'] == reader
        assert all(header.get(k) == author.get(k) for k in ('sourceHash', 'writer', 'request', 'format', 'edits'))
        if tools is None:
            tools = header['tools']
            assert 'tools/simulation/author38/recover.mjs' in tools
            assert all('tools/simulation/clauses99/' + k + '.mjs' in tools for k in ('transaction', 'replay', 'assign'))
            verify_files(root, tools)
        assert tools == header['tools'] and digest(data) == header['compressed']
        raw = gzip.decompress(data.read_bytes())
        assert sha(raw) == header['raw'] and raw.endswith(b'\n')
        counts = dict(whole=0, pieces=0, boundaries=0)
        errors = Counter()
        for j, (body, say) in enumerate(zip(raw.splitlines(), messages([author]), strict=True)):
            p, record = next(plan_stream), json.loads(body)
            assert p['id'] == f'clauses99-{i*100+j:05d}'
            verify_record(p, record, say)
            for k in counts:
                counts[k] += record['verified'][k]
            reason = record.get('error') or record['whole'].get('error') or next(
                (t['error'] for t in record['parts'] if t.get('error')), None)
            if reason:
                errors[reason] += 1
            yield p, record, author['writer'], i, j, sha(body)
        assert counts == header['counts'] and errors == header['errors']
        headers.append(dict(part=i, writer=author['writer'], claim=author['claim'], receipt=author['file'],
                            header=digest(path), raw=header['raw'], compressed=header['compressed'],
                            sourceHash=header['sourceHash'], request=header['request'], counts=counts))
    assert next(plan_stream, None) is None


def scenes(plan, record, writer, packet, position, receipt):
    """Whole is one transaction. Each piece carries all committed earlier exchanges."""
    for lane in lanes:
        if not record['verified'][lane] or (lane == 'pieces' and record['goals'] == 1):
            continue
        sequence = [record['whole']] if lane == 'whole' else record['parts']
        history = []
        for i, step in enumerate(sequence):
            uid = f"{plan['id']}-{lane}-{i}"
            row = step['result']
            yield dict(row, id=uid, situation=plan['id'], parent=plan['family'], split='train', kind=lane,
                       writer=writer, packet=packet, packetIndex=position, turn=i, isFinal=i+1 == len(sequence),
                       program=plan['key'], receipt=receipt, history=list(history), context=step['context'],
                       targets=step['targets'], goals=record['goals'])
            if i+1 < len(sequence):
                after = sequence[i+1]['result']['scene']
                assert encoded(after) == row['afterDigest']
                history.append(dict(row, id=uid, after=after))


def output_paths():
    return [work / 'boundaries.jsonl.gz', work / 'ledger.jsonl.gz', work / 'overlap.json',
            *(runs / slug / 'scene.jsonl' for slug in shards)]


def boundary(plan, record):
    assert record['verified']['pieces'] and record['verified']['boundaries']
    assert len(record['cuts']) == record['goals']-1
    reading = {k: record['reading'][k] for k in ('say', 'sourceOrder', 'syntax')}
    return dict(id=plan['id'], parent=plan['family'], reading=reading,
                cuts=record['cuts'], fold=fold(plan['family']))


def probe(part):
    """Standalone packet for schema checks. Reservations remain provisional."""
    assert 0 <= part < 100
    eligible, prior, assigned, inputs, registry = metadata()
    sample = [p for i, p in enumerate(plans(eligible, assigned, registry)) if i//100 == part]
    restored = receipts([inputs[part]], registry, part)
    lock = overlap(assigned[part*100:(part+1)*100], restored, prior)
    reader = read(control)['reader']
    headers, labels, groups = [], [], {lane: [] for lane in lanes}
    for item in records(iter(sample), restored, registry, reader, headers, part):
        plan, record = item[:2]
        if plan['family'] in lock['excludeParents']:
            continue
        if record['verified']['boundaries']:
            labels.append(boundary(plan, record))
        if fold(plan['family']) == 'train':
            for row in scenes(*item):
                groups[row['kind']].append(row)
    path = work / f'probe-{part}'
    files = {'boundaries.jsonl.gz': gzip.compress(b''.join(map(line, labels)), mtime=0),
             'overlap.json': document(lock)}
    files.update({lane + '.jsonl': b''.join(map(line, rows)) for lane, rows in groups.items()})
    proof = dict(probe=True, trainable=False, packet=headers[0], reader=reader, plans=registry['plans'],
                 folds=Counter(q['fold'] for q in labels), rows={k: len(v) for k, v in groups.items()},
                 implementation=implementation(), files={k: checked(path / k, v) for k, v in files.items()})
    checked(path / 'probe.json', document(proof))
    print('probe', part, proof['folds'], proof['rows'], path, flush=True)
    return path, proof, lock


def install(tmp, check):
    # Finish the complete audit before materializing any trajectory.
    paths = output_paths()
    hashes = {p.relative_to(runs).as_posix(): digest(tmp / p.relative_to(runs)) for p in paths}
    for p in paths:
        if check or p.exists():
            assert digest(p) == hashes[p.relative_to(runs).as_posix()], ('Different frozen output', p)
    for p in paths:
        if not check and not p.exists():
            p.parent.mkdir(exist_ok=True, parents=True)
            with (tmp / p.relative_to(runs)).open('rb') as src, p.open('xb') as dst:
                shutil.copyfileobj(src, dst)
    return hashes


def collect(check=False):
    pins = implementation()
    eligible, prior, assigned, inputs, registry = metadata()
    base = read(control)
    restored = receipts(inputs, registry)
    lock = overlap(assigned, restored, prior)
    forbidden = set(lock['excludeParents'])
    families = {name: Counter() for name in sorted(eligible)}
    headers, totals = [], Counter()
    operations = {name: Counter() for name in shards}
    owners = {name: set() for name in shards}
    by_fold = defaultdict(Counter)
    texts = {f: {k: Counter() for k in (*lanes, 'boundaries')} for f in ('train', 'development')}
    with TemporaryDirectory(dir=runs, prefix='clauses99-collect.') as directory:
        tmp = Path(directory)
        for path in output_paths():
            (tmp / path.relative_to(runs)).parent.mkdir(parents=True, exist_ok=True)
        local = tmp / work.name
        with ExitStack() as files:
            def compressed(name):
                stream = files.enter_context((local / name).open('xb'))
                return files.enter_context(gzip.GzipFile(filename='', fileobj=stream, mode='wb', mtime=0))

            labels = compressed('boundaries.jsonl.gz')
            ledger = compressed('ledger.jsonl.gz')
            out = {s: files.enter_context((tmp / s / 'scene.jsonl').open('xb')) for s in shards}
            stream = plans(eligible, assigned, registry)
            for item in records(stream, restored, registry, base['reader'], headers):
                p, r, writer, packet, pos, receipt = item
                parent = p['family']
                split = fold(parent)
                role = 'quarantine' if parent in forbidden else split
                verified = r['verified']
                member = families[parent]
                member['requests'] += 1
                member.update(verified)
                totals.update(verified)
                by_fold[role]['requests'] += 1
                by_fold[role].update(verified)
                if verified['pieces'] and r['goals'] > 1:
                    by_fold[role]['pieceRows'] += r['goals']
                    by_fold[role]['withHistory'] += r['goals']-1
                ledger.write(line(dict(id=p['id'], parent=parent, program=p['key'], packet=packet,
                                       packetIndex=pos, receipt=receipt, writer=writer, fold=split,
                                       quarantine=parent in forbidden, goals=r['goals'], verified=verified)))
                if role == 'quarantine':
                    continue
                if verified['boundaries']:
                    reading = r['reading']
                    labels.write(line(boundary(p, r)))
                    texts[split]['boundaries'][sha(blend.normalized(reading['say']).encode())] += 1
                    by_fold[role]['cuts'] += len(r['cuts'])
                    by_fold[role]['gaps'] += len(reading['sourceOrder'])-1
                for row in scenes(*item):
                    texts[split][row['kind']][sha(blend.normalized(row['say']).encode())] += 1
                    if split != 'train':
                        continue
                    slug = shard(parent, row['kind'])
                    out[slug].write(line(row))
                    owners[slug].add(parent)
                    operations[slug].update(c['type'] for c in row['calls'])
                    operations[slug]['STOP'] += 1
        assert len(headers) == 100 and sum(s['requests'] for s in by_fold.values()) == 10000
        # Measure text reuse separately. A generic goal can occur in several
        # topics even when their plans and complete boards never overlap.
        lock['internalOverlap'] = {}
        for train, known in texts['train'].items():
            for dev, seen in texts['development'].items():
                common = known.keys() & seen.keys()
                lock['internalOverlap'][train + '/' + dev] = dict(
                    distinct=len(common), train=sum(known[k] for k in common), development=sum(seen[k] for k in common))
        lock['publicHits'] = len(lock['hits'])
        lock['publicRows'] = len({h['id'] for h in lock['hits']})
        lock['publicFamilies'] = len(forbidden)
        lock['priorExposure'] = Counter()
        for key in base['sources']:
            for trace in blend.lines(runs / key / 'input4.jsonl'):
                parent = trace.get('parent')
                if parent in eligible:
                    lock['priorExposure'][parent] += 1
        (local / 'overlap.json').write_bytes(document(lock))
        assert pins == implementation()
        hashes = install(tmp, check)
    groups = {}
    for slug, ops in operations.items():
        assert ops['STOP'] > 0
        groups[slug] = dict(rows=ops['STOP'], decisions=ops.total(), operations=ops,
                            families=len(owners[slug]), accepted=hashes[slug + '/scene.jsonl'],
                            lane=slug.split('-')[1])
    train = by_fold['train']
    assert sum(g['rows'] for g in groups.values()) == train['whole'] + train['pieceRows']
    inputs = {name: digest(source / name) for name in ('manifest.json', 'assignments.jsonl', 'order.jsonl')}
    inputs.update(read(source / 'manifest.json')['files'])
    author = {name: digest(owner / name) for name in ('inputs.jsonl', 'allocation.json')}
    result = dict(stage='clauses99', campaign=campaign, forced=True, policyInference=False, sourceFiles=inputs,
                  writerFiles=author, control=control_hash, plans=registry['plans'], reader=base['reader'],
                  menu=base['menu'], header=blend.original_menu, implementation=pins, packets=headers,
                  tools=read(archive / 'part-0.json')['tools'], outputs=hashes, shards=groups,
                  verified=totals, counts=dict(by_fold, attempts=10000), families=families, publicHits=lock['publicHits'],
                  publicRows=lock['publicRows'], publicFamilies=len(forbidden), internalOverlap=lock['internalOverlap'],
                  inheritedTrainingRows={k: n for k, n in lock['priorExposure'].items() if k in forbidden},
                  developmentParents=sorted(f for f in eligible if fold(f) == 'development'),
                  excludedParents=sorted(prior | forbidden), rows=train['whole'] + train['pieceRows'])
    token = checked(selection, document(result), check)
    print('clauses99', dict(by_fold), 'public hits', lock['publicHits'], 'families', len(forbidden), token, flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--check', action='store_true', help='Compare derived files with the frozen collection')
    action.add_argument('--probe', type=int, help='Prepare one diagnostic packet outside the training packs')
    args = parser.parse_args()
    if args.probe is None:
        collect(args.check)
    else:
        probe(args.probe)
