"""Assemble verified circuit91 training episodes. No model, author or reader.

Run with --check for a read-only census or --write to freeze the same bytes.
Scene numbers, original call indices and source indices start at zero.
All selection, target and receipt information is offline provenance only.
"""
import argparse
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import gzip
import io
import json
import re
import sys

ROOT = Path(__file__).resolve().parents[3]
RUNS = ROOT / 'runs'
LINEAGE = ROOT / 'tests/lineage/simulation'
AUDIT = LINEAGE / 'circuit91'
BATCH = ROOT.parent / 'sop-llm-dataset/datasets/common/simulation/batches/circuit91'
WEB = ROOT.parent / 'nlu-demo/benchmarks/webmeet'
ASSIGNMENTS = '2b87f1bb60ae33d6d5300a196c3508b88ffa8c4ce22d93d9fdb2654bd2987964'
REPORT = '12a8ce135e4f6d7e32bf29dc2e91e01309caa579203db59729ed64981bab56fb'
REPLAY = {
    'verified': (8, 'b9c0622', '187d7fd2df32f42a52c999d37c637d40e1fc2ff9b303aa937073e8c2f46f863b'),
    'digest': (3, '0432191', '5d895d7728ae3f6be45d49fc98b8038815efdeab362855d093eab329fb6e7e31'),
}
CONTRAST = re.compile(r'^mass38/order74-[A-Z]-contrast')


def sha(body):
    return sha256(body).hexdigest()


def digest(path):
    h = sha256()
    with path.open('rb') as stream:
        for buf in iter(lambda: stream.read(1024 * 1024), b''):
            h.update(buf)
    return h.hexdigest()


def encoded(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()


def checked(path, expected=None):
    data = path.read_bytes()
    if expected:
        assert sha(data) == expected, path
    return data


def read(path, expected=None):
    return json.loads(checked(path, expected))


def relative(path):
    return path.relative_to(ROOT.parent).as_posix()


def compressed(data):
    stream = io.BytesIO()
    with gzip.GzipFile(filename='', mode='wb', fileobj=stream, compresslevel=3, mtime=0) as f:
        f.write(data)
    return stream.getvalue()


def freeze(path, data, write):
    stamp = sha(data)
    if path.exists():
        assert digest(path) == stamp, ('Refusing to replace different output', path)
    elif write:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as f:
            f.write(data)
        assert digest(path) == stamp, path
    return dict(path=relative(path), bytes=len(data), sha256=stamp)


def archive(name, rows, write):
    raw = b''.join(line + b'\n' for line in rows)
    data = compressed(raw)
    assert gzip.decompress(data) == raw
    return dict(freeze(BATCH / name, data, write), rows=len(rows), raw=sha(raw))


def key(text):
    return sha(' '.join(text.split()).casefold().encode())


def development():
    """Check the inherited input4 exclusions and the current decomposition study.

    Hash only complete visitor messages. No reference plan or effect is used.
    """
    paths = [WEB / 'cases/context' / p for p in (
        'invariance35/exclude.json', 'stories35/exclude.json',
        'references31/pairs.jsonl', 'clutter/requests.jsonl',
        'decomposition90/independent.jsonl', 'decomposition90/dependent.jsonl',
        'decomposition90/controls.jsonl')]
    reserved = set()
    for path in paths:
        if path.name == 'exclude.json':
            reserved.update(read(path))
            continue
        with path.open('rb') as f:
            for item in map(json.loads, f):
                if 'parts' in item:
                    reserved.add(key(''.join(item['parts'])))
                elif 'branches' in item:
                    reserved.add(key(item['last']))
                    if item.get('detour'):
                        reserved.add(key(item['detour']))
                    reserved.update(key(v['request']) for v in item['branches'])
                else:
                    reserved.add(key(item['say']))
    split = LINEAGE / 'find39/split.json'
    return reserved, set(read(split)['development']), {
        relative(p): digest(p) for p in [split, *paths]
    }


def candidates(schedule, report):
    path = AUDIT / 'assignments.jsonl.gz'
    assert digest(path) == ASSIGNMENTS
    selected = defaultdict(dict)
    counts = defaultdict(Counter)
    totals = Counter()
    with gzip.open(path, 'rb') as f:
        for line in f:
            a = json.loads(line)
            source, i, label = a['source'], a['index'], a['label']
            assert source in schedule['sources'] and i == counts[source].total()
            counts[source][label] += 1
            totals[label] += 1
            if label not in ('split', 'keep'):
                continue
            assert a['ordered'] and not a['masked'] and not a['reasons']
            assert a['edits'] == len(a['goals']) and a['units'] > 1
            assert a['edits'] == (a['units'] if label == 'split' else 1)
            indices = [g['calls'] for g in a['goals']]
            assert sum(indices, []) == list(range(len(a['operations'])))
            selected[source][i] = dict(
                id=a['id'], parent=a['parent'], label=label, units=a['units'],
                indices=indices, operations=a['operations'], assignment=sha(line.rstrip(b'\n')))
    assert totals == report['total']['labels']
    assert totals.total() == schedule['rows'] == report['total']['rows']
    for name, info in schedule['sources'].items():
        assert counts[name].total() == info['rows']
        assert counts[name] == report['sources'][name]['labels']
    return selected


def replays(phase, selected, report, schedule, jobs, menu):
    """Every assigned candidate must occur once on its original modulo lane."""
    count, revision, code = REPLAY[phase]
    planned = [(s, i) for s, group in selected.items()
               if phase == 'verified' or CONTRAST.match(s) for i in group]
    entries, proofs = {}, []
    for shard in range(count):
        stem = RUNS / 'circuit91' / phase / ('part-' + str(shard))
        body, header = stem.with_suffix('.jsonl.gz'), stem.with_suffix('.json')
        m = read(header)
        job = jobs['b31-proof91' + phase + str(shard)]
        assert job['state'] == 'done' and job['exit'] == 0
        assert m['sourceSchedule'] == report['schedule'] and m['script'] == code
        assert m['assignments'] == ASSIGNMENTS and m['projection'] == report['projection']
        assert m['reader'] == schedule['reader'] and m['menu'] == menu
        assert m['condition'] == 'input4' and m['shards'] == count and m['shard'] == shard
        assert m['parameterRules'] == dict(name=True, arrow=True, property=True, size=True)
        assert m.get('source') == ('digest' if phase == 'digest' else None)
        assert m['planned'] == len(planned)
        h = sha256()
        labels, accepted, errors, stats = Counter(), Counter(), Counter(), Counter()
        with gzip.open(body, 'rb') as f:
            for pos, line in zip(planned[shard::count], f, strict=True):
                h.update(line)
                record = json.loads(line)
                source, index = pos
                a = selected[source][index]
                assert (record['source'], record['index']) == pos and pos not in entries
                assert (record['id'], record['family'], record['label']) == (a['id'], a['parent'], a['label'])
                assert line.endswith(b'\n')
                entries[pos] = (shard, labels.total(), line[:-1])
                labels[a['label']] += 1
                if record['accepted']:
                    assert record['phase'] == 'verified' and 'error' not in record
                    accepted[a['label']] += 1
                    for u in record['units']:
                        stats['units'] += 1
                        stats['decisions'] += len(u['targets'])
                        stats['history'] += int(bool(u['context']['history']))
                        stats['priorReplies'] += int('assistant' in u['context']['turns'])
                else:
                    error = record['error'].split('\n')[0].split(' literal.')[0][:80]
                    errors[record['phase'] + ' / ' + error] += 1
        assert h.hexdigest() == m['raw'] and m['rows'] == labels.total()
        assert m['labels'] == labels and m['accepted'] == accepted and m['errors'] == errors
        assert all(m[k] == stats[k] for k in ('units', 'history', 'priorReplies', 'decisions'))
        proofs.append(dict(job=job['id'], shard=shard, rows=m['rows'], labels=labels,
                           accepted=accepted, raw=m['raw'], gzip=digest(body), header=digest(header)))
    assert len(entries) == len(planned)
    return entries, dict(revision=revision, replay=code, rows=len(entries), shards=proofs)

def unit_scene(row, episode_id, index, u):
    # The sourceOrder projection is exposed to the overlap checker only.
    # fit31 consumes the actual archived SOP, with no tokenization or parsing of say.
    step = dict(id=f'{episode_id}.{index}', unit=index,
                say=' '.join(t['value'] for t in u['sourceOrder']),
                sceneDigest=u['scene'], afterDigest=u['after'], afterFocus=u['afterFocus'],
                targetsDigest=sha(encoded(u['targets'])), eventsDigest=u['events'])
    for field in ('syntax', 'sourceOrder', 'calls', 'indices', 'focus', 'expectedStart',
                  'reply', 'replySyntax'):
        step[field] = u[field]
    if index == 0:
        step['scene'] = row['scene']
    return step


def derive(row, trace, record, a, menu, episode_id, link, held):
    units = record['units']
    reference = record['reference']
    assert reference['decisions'] == len(row['calls']) + 1
    assert reference['after'] == trace['after']
    if row.get('expectedStart'):
        assert reference['start'] == row['expectedStart']
    if record['label'] == 'keep':
        assert units == []
        return
    assert len(units) == a['units'] == len(a['indices'])
    history = list(row['history'])
    assert not history, 'No strict split assignment in this order74 schedule has prior user turns'
    previous_scene, focus = trace['before'], row.get('focus', '')
    for j, u in enumerate(units):
        assert u['indices'] == a['indices'][j]
        assert u['calls'] == [row['calls'][k] for k in u['indices']]
        assert u['scene'] == previous_scene and u['focus'] == focus
        assert u['syntax'] and u['sourceOrder'] and u['reply'] and u['replySyntax']
        assert u['context']['condition'] == 'input4'
        assert u['context']['turns'] == ['user', 'assistant'] * j
        assert bool(u['context']['history']) == bool(j)
        targets = u['targets']
        assert len(targets) == len(u['calls']) + 1 and targets[-1][1] == 0
        assert all(x == -1 for x in targets[-1][2:])
        assert [menu['ops'][t[1]] for t in targets[:-1]] == [c['type'] for c in u['calls']]
        assert all(t[0] < n[0] for t, n in zip(targets, targets[1:]))
        for t in targets:
            n = len(menu['slots'][t[1]])
            assert all(0 <= p < menu['constants'] + t[0] for p in t[2:2 + n])
            assert all(p == -1 for p in t[2 + n:])
        for field in ('scene', 'after', 'expectedStart', 'events'):
            assert re.fullmatch('[0-9a-f]{64}', u[field])
        step = unit_scene(row, episode_id, j, u)
        assert key(step['say']) not in held, ('Development overlap', row['parent'], episode_id, j)
        current = dict(step, parent=row['parent'], writer=row['writer'], split='train',
                       origin=link, episode=episode_id, history=list(history))
        for k in ('opening', 'openingAxis', 'initialQuestion', 'composeKnowledge'):
            if k in row:
                current[k] = row[k]
        yield current
        history.append(step)
        previous_scene, focus = u['after'], u['afterFocus']
    assert previous_scene == reference['after'] and focus == reference['focus']


def originals(source, spec):
    """Verify the schedule, scene, trace, overlap lock and actual pack."""
    folder = RUNS / source
    scene = RUNS / Path(source).name / 'scene.jsonl'
    trace = folder / 'input4.jsonl'
    pack = folder / 'input4.npz'
    assert digest(pack) == spec['packed'], source
    if spec.get('weights'):
        assert digest(LINEAGE / spec['weightFile']) == spec['weights']
    meta = read(folder / 'input4.json')
    lock = read(folder / 'overlap.json', meta['overlap'])
    assert lock['accepted'] == meta['accepted'] == spec['accepted']
    assert lock['rows'] == meta['rows'] == spec['rows']
    assert meta['trace'] == spec['trace'] and not lock['excludeParents']
    for name, expected in lock.get('development', {}).items():
        assert digest(WEB / name) == expected
    assert digest(scene) == spec['accepted'] and digest(trace) == spec['trace']
    with scene.open('rb') as src, trace.open('rb') as log:
        for i, (line, t) in enumerate(zip(src, log, strict=True)):
            yield i, line.rstrip(b'\n'), t.rstrip(b'\n'), meta['menu']
    assert i + 1 == spec['rows']


def check_source(row, trace, record, a, held, reserved):
    assert row['split'] == 'train' and row['sourceOrder']
    assert row['parent'] not in reserved
    assert row['writer'] and row['writer'] == trace['writer']
    assert row['id'] == trace['id'] == a['id'] == record['id']
    assert row['parent'] == trace['parent'] == a['parent'] == record['family']
    assert [c['type'] for c in row['calls']] == a['operations']
    assert len(row['history']) == trace['turns']
    for value, expected in [('syntax', 'input'), ('calls', 'labels')]:
        assert sha(encoded(row[value])) == trace[expected]
    for past in [*row['history'], row]:
        assert key(past['say']) not in held, ('Development overlap', row['parent'], row['id'])
    if row['history']:
        last = row['history'][-1]
        assert last['after'] == row['scene']
        assert last['afterDigest'] == trace['before']
    else:
        assert sha(encoded(row['scene'])) == trace['before']
    if 'afterDigest' in row:
        assert row['afterDigest'] == trace['after']
    else:
        assert sha(encoded(row['after'])) == trace['after']


def bundle(original, replay, link, episode_id, row, writer):
    """Preserve exact JSON objects and their source hashes without reserializing."""
    header = encoded(dict(episode=episode_id, parent=row['parent'], writer=writer,
                          split='train', origin=link))
    return header[:-1] + b',"original":' + original + b',"replay":' + replay + b'}'


def load_inputs():
    report = read(AUDIT / 'order74.json', REPORT)
    schedule = read(LINEAGE / 'order74/schedule.json', report['schedule'])
    assert schedule['stage'] == report['stage'] == 'order74'
    archive = read(LINEAGE / 'order74/audit.json')['archives']['wireVSS']
    trained = read(RUNS / 'mass38/wireVSS-mass38-order74-731.json', archive['manifest'])
    assert archive['archive'] == report['archive'] == trained['sha256']
    assert trained['params']['relabel'] == report['schedule']
    assert digest(ROOT / 'models/common/circuits.mjs') == report['projection']
    assert digest(LINEAGE / 'product38/menu.json') == schedule['menu']
    plans = candidates(schedule, report)
    jobs = {j['task']: j for j in read(AUDIT / 'replay-jobs.json')}
    attempts, receipts = {}, {}
    for phase in REPLAY:
        attempts[phase], receipts[phase] = replays(
            phase, plans, report, schedule, jobs, trained['params']['menu'])
    prior = attempts['verified']
    updated = attempts['digest']
    assert set(updated) == {p for p in prior if CONTRAST.match(p[0])}
    previous = []
    for p, (_, _, line) in updated.items():
        old = prior[p][2]
        assert json.loads(old)['input'] == json.loads(line)['input']
        previous.append(old)
        prior[p] = updated[p]
    source_logs = [AUDIT / name for name in ('replay-jobs.json', 'inventory-jobs.json')]
    provenance = dict(stage='order74', schedule=report['schedule'], modelArchive=report['archive'],
                      sourceReport=REPORT, assignments=ASSIGNMENTS, projection=report['projection'],
                      reader=schedule['reader'], replay=receipts,
                      jobs={relative(f): digest(f) for f in source_logs},
                      assembly=digest(Path(__file__)))
    return schedule, plans, prior, previous, provenance


def build(write=False):
    schedule, plans, records, superseded, proof = load_inputs()
    held, reserved, dev_files = development()
    reserved.update(schedule['excludedParents'])
    by_family = defaultdict(list)
    episodes, rejected, ids = {}, {}, set()
    origin_stats = {}
    labels, totals, decisions, authors, reasons = (Counter() for _ in range(5))
    scene_hashes, scene_sizes = {}, {}
    for source, options in plans.items():
        spec = schedule['sources'][source]
        counts, candidates_by_family, writer_counts = Counter(), set(), Counter()
        folder = 'circuit91-' + Path(source).name
        data = bytearray()
        phase = 'digest' if CONTRAST.match(source) else 'verified'
        for i, line, log, menu in originals(source, spec):
            if i not in options:
                continue
            a = options[i]
            row, trace = json.loads(line), json.loads(log)
            shard, position, raw = records.pop((source, i))
            r = json.loads(raw)
            assert r['input'] == sha(line)
            check_source(row, trace, r, a, held, reserved)
            parent, writer = row['parent'], row['writer']
            label = r['label']
            labels[label] += 1
            writer_counts[writer] += 1
            authors[writer] += 1
            candidates_by_family.add(parent)
            eid = 'circuit91-' + sha(encoded([source, i, row['id']]))[:24]
            assert eid not in ids
            ids.add(eid)
            link = dict(source=source, index=i, id=row['id'], input=r['input'],
                        trace=sha(log), assignment=a['assignment'], phase=phase,
                        shard=shard, position=position, receipt=sha(raw))
            packet = bundle(line, raw, link, eid, row, writer)
            status = 'accepted' if r['accepted'] else 'rejected'
            counts[status + label.title()] += 1
            counts['selected'] += 1
            entry = dict(episode=eid, source=source, index=i, id=row['id'],
                         writer=writer, status=status, label=label)
            if r['accepted']:
                episodes[eid] = packet
                if label == 'split':
                    entry['scenes'] = dict(slug=folder, first=counts['units'], count=len(r['units']))
                for step in derive(row, trace, r, a, menu, eid, link, held):
                    counts['units'] += 1
                    counts['withHistory'] += int(bool(step['history']))
                    counts['decisions'] += len(step['calls']) + 1
                    decisions.update(t['type'] for t in step['calls'])
                    decisions['STOP'] += 1
                    data.extend(encoded(step))
                    data.extend(b'\n')
            else:
                reasons[r['phase']] += 1
                rejected[eid] = packet
                counts['rejectedPartialUnits'] += len(r['units'])
            by_family[parent].append(entry)
        assert counts['selected'] == len(options)
        totals.update(counts)
        item = dict(counts=counts, families=len(candidates_by_family), writers=writer_counts,
                    schedule=spec, replay=phase, overlap=digest(RUNS / source / 'overlap.json'))
        if data:
            file = RUNS / folder / 'scene.jsonl'
            assert folder not in scene_hashes
            assert data.count(b'\n') == counts['units']
            item['scene'] = freeze(file, data, write)
            scene_hashes[folder] = item['scene']['sha256']
            scene_sizes[folder] = counts['units']
        origin_stats[source] = item
    assert not records
    assert labels.total() == totals['selected'] == len(ids) == len(episodes) + len(rejected)
    assert totals['decisions'] == decisions.total()
    assert totals['units'] == decisions['STOP'] == sum(scene_sizes.values())

    # The same family may span multiple author or assignment folders. All its
    # accepted variants are contiguous in one stable bucket. Rejections remain
    # accessible to the group index and never supply partial training steps.
    buckets, failures, family_rows = defaultdict(list), [], []
    combined = Counter()
    for parent, entries in sorted(by_family.items()):
        bucket = sha(parent.encode())[0]
        if len({entry['source'] for entry in entries}) > 1:
            combined['multipleSources'] += 1
        statuses = {entry['status'] for entry in entries}
        if len(statuses) == 2:
            combined['bothAcceptedAndRejected'] += 1
        for entry in sorted(entries, key=lambda e: (e['source'], e['index'])):
            eid = entry['episode']
            if entry['status'] == 'accepted':
                entry['archive'] = f'episodes/{bucket}.jsonl.gz'
                entry['row'] = len(buckets[bucket])
                buckets[bucket].append(episodes.pop(eid))
            else:
                entry['archive'] = 'rejected.jsonl.gz'
                entry['row'] = len(failures)
                failures.append(rejected.pop(eid))
        family_rows.append(encoded(dict(parent=parent, split='train', origins=entries)))
    assert not episodes and not rejected
    archives = {}
    for bucket in sorted(buckets):
        name = f'episodes/{bucket}.jsonl.gz'
        archives[name] = archive(name, buckets[bucket], write)
    for name, rows in [('rejected.jsonl.gz', failures), ('superseded.jsonl.gz', superseded),
                       ('families.jsonl.gz', family_rows)]:
        archives[name] = archive(name, rows, write)
    assert sum(v['rows'] for k, v in archives.items() if k.startswith('episodes/')) == (
        totals['acceptedSplit'] + totals['acceptedKeep'])
    manifest = dict(
        batch='circuit91', split='train', version=1, provenance=proof,
        labels=labels, counts=totals, writers=authors, families=len(by_family),
        familyCoverage=combined, rejectedPhases=reasons, operations=decisions,
        overlap=dict(inputs=dev_files, reservedFamilies=len(reserved), messages=len(held),
                     matches=0, method='Complete visitor messages. Collapse whitespace, casefold, UTF-8, SHA-256.'),
        sources=origin_stats, archives=archives, scenes=scene_hashes, turns=scene_sizes,
        notes=[
            'Use family as the partition key for any future allocation. Every current parent is training only.',
            'All indices are zero-based. The first hex digit of SHA-256(parent) selects the accepted archive.',
            'The source link identifies the original assignment index, input trace and replay shard position.',
            'Corrected digest receipts replace the first attempt for all contrast assignments. Superseded contains the original attempts.',
            'Each keep receipt preserves the intact order74 example for boundary supervision. It adds no duplicate scene.',
            'A split adds one scene per confirmed write, including all its lookups. Rejected partial histories add no scenes.',
            'The first scene is inline. Later boards are commitments to actual results and must be recreated and checked by the encoder.',
            'Say joins projected SOP coordinate values for overlap checks. Only the archived syntax and sourceOrder supply language input.',
            'This is training provenance. No new messages, language models, scored examples or inferred actions were introduced.'
        ])
    body = (json.dumps(manifest, ensure_ascii=False, indent=2) + '\n').encode()
    result = freeze(BATCH / 'manifest.json', body, write)
    return dict(manifest=result, written=write, families=len(by_family),
                multiSource=combined['multipleSources'], origins=len(origin_stats),
                labels=labels, counts=totals, sceneFiles=len(scene_hashes),
                archiveBytes=sum(a['bytes'] for a in archives.values()))


if __name__ == '__main__':
    if not __debug__:
        sys.exit('This command requires Python assertions.')
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true', help='Verify in memory without creating output paths.')
    mode.add_argument('--write', action='store_true', help='Write new outputs and verify existing identical outputs.')
    print(json.dumps(build(parser.parse_args().write), indent=2))

