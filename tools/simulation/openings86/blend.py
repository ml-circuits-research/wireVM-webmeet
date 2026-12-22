"""Assemble blend86 from verified input4 packs. No model or reader is invoked.

Run this before contrasts74/coverage.py blend86. The source order is the
unaltered opening86 sequence, then the four campaigns in the order below,
with numeric shard order inside each campaign. No assignment is sampled.
"""
from collections import Counter, defaultdict
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import gzip
import json
import sys

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'contrasts74'))
from schedule import root, data, digest, logs, read, runs, save, verify
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from twins88.pack import Author

campaigns = ('connections86', 'renames86', 'twins88', 'interleave88')
web = root.parent / 'nlu-demo/benchmarks/webmeet'
# SHA-256 of json.dumps(menu, sort_keys=True) for all 96 opening86 sources.
# Includes class masks, positions, bins and dimensions as well as slot order.
original_menu = 'c36d09b037ccdbd3e6c77fad5629ed92257db5710fc0574da32284dc017c4376'


def encoded(value):
    return sha256(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()


def lines(path):
    with path.open('rb') as stream:
        yield from map(json.loads, stream)


def normalized(text):
    return ' '.join(text.split()).casefold()


def visitor_messages(obj):
    """Only complete utterances. In particular, do not reserve parts of a request."""
    if isinstance(obj, list):
        for item in obj:
            yield from visitor_messages(item)
    elif isinstance(obj, dict):
        if 'parts' in obj and isinstance(obj['parts'], list) and all(isinstance(t, str) for t in obj['parts']):
            yield ''.join(obj['parts'])
            return
        for field, value in obj.items():
            if field in ('say', 'text', 'input', 'request', 'detour', 'last', 'long', 'short', 'open', 'recall'):
                if isinstance(value, str):
                    yield value
            elif field in ('messages', 'texts') and isinstance(value, list):
                yield from (t for t in value if isinstance(t, str))
            elif field in ('turns', 'branches', 'examples', 'cases', 'stories', 'sessions'):
                yield from visitor_messages(value)


def case_texts(rel, row):
    if rel == 'axes/contrasts.json':
        return row[1:3]
    if rel in ('axes/scope.json', 'axes/holdout.json'):
        return [row[1]]
    if rel == 'continuity/profile-recall.json':
        return row[:2]
    if rel == 'context/questions.jsonl':
        return [row['answer']]
    if rel == 'context/distance/cases.jsonl':
        return [row['say'], row['direct']]
    if rel.startswith('context/transfer26/'):
        return [row['reply']]
    if rel == 'clarifications/branches.json':
        return [*visitor_messages(row), *(reply[0] for reply in row['answers'])]
    return visitor_messages(row)


def public_messages():
    """Hash the developer-visible messages only. No expected actions or scores."""
    folder = web / 'cases'
    files, index = {}, defaultdict(set)
    for p in sorted(folder.rglob('*')):
        if p.suffix not in ('.json', '.jsonl') or 'job-' in p.name:
            continue
        if any(part.casefold().startswith('sealed') for part in p.relative_to(folder).parts):
            continue
        rel = p.relative_to(folder).as_posix()
        if p.name in ('check.json', 'proof.jsonl', 'manifest.json', 'registration.json'):
            continue
        # Evaluation job records contain hashes or scoring prompts under
        # "input". Those are never visitor messages.
        if rel.startswith('context/verification/'):
            continue
        if rel.startswith('context/transfer26/') and p.name not in (
                'a.jsonl', 'b.jsonl', 'c.jsonl', 'a-late-copyedits.jsonl', 'b-late-copyedits.jsonl'):
            continue
        rows = read(p) if p.suffix == '.json' else list(lines(p))
        if rel == 'continuity/profile-recall.json':
            rows = [*rows['pairs'], rows['control']]
        if rel == 'context/profile31/replies.json':
            rows = rows['result']
            assert all(r['split'] == 'development' for r in rows)
        if not isinstance(rows, list):
            rows = [rows]
        seen = False
        for number, row in enumerate(rows, 1):
            if p.name == 'exclude.json':
                index[row].add((rel, number, 0, 'precomputed'))
                seen = True
                continue
            for position, text in enumerate(case_texts(rel, row), 1):
                if text.strip():
                    key = sha256(normalized(text).encode()).hexdigest()
                    index[key].add((rel, number, position, sha256(text.encode()).hexdigest()))
                    seen = True
        if seen:
            files[rel] = digest(p)
    return files, index


def base_schedule():
    old = logs / 'order74/schedule.json'
    path = logs / 'opening86/schedule.json'
    spec = read(path)
    previous = read(old)
    assert spec['stage'] == 'opening86' and spec['control'] == digest(old)
    assert read(path.with_name('inventory.json'))['schedule'] == digest(path)
    assert spec['orderedOpening'] == digest(logs / 'openings86/comparison.json')
    assert spec['rows'] == previous['rows'] == 189560
    assert spec['operations'] == previous['operations']
    assert spec['weightedDecisions'] == previous['weightedDecisions']
    assert sum(x['replacements'] for x in spec['refreshed'].values()) == 1087
    for (key, entry), (prior, before) in zip(spec['sources'].items(), previous['sources'].items(), strict=True):
        if key in spec['refreshed']:
            assert entry['original'] == prior and entry['rows'] == before['rows']
            assert all(entry.get(k) == before.get(k) for k in ('weights', 'weightFile'))
        else:
            assert key == prior and entry == before, key

    mode = 'wireVSS'
    archive = root / 'models/wireVSS/weights/candidates/mass38/wireVSS-mass38-order74-731.zip'
    proof = read(logs / 'order74/audit.json')['archives'][mode]
    record = read(archive.with_suffix('.json'))
    assert digest(archive.with_suffix('.json')) == proof['manifest']
    assert digest(archive) == proof['archive'] == record['sha256'] == digest(runs / 'mass38' / archive.name)
    params = record['params']
    assert params['relabel'] == digest(old) and params['profileTraining'] == 'profile43'
    assert params['inputProjection'] == 'pointer' and params['argumentContext'] == 'prefix'
    assert params['reader'] == spec['reader'] and params['sourceOrder'] and params['nominalSpans']
    assert spec['menu'] == digest(logs / 'product38/menu.json')
    for key in spec['sources']:
        menu = read(runs / key / 'input4.json')['menu']
        assert menu['dataset'] == params['menu'], ('Different dataset', key)
        assert sha256(json.dumps(menu, sort_keys=True).encode()).hexdigest() == original_menu, ('Re-encoded menu', key)
    spec.update(stage='blend86', parent='order74', parents={mode: proof['archive']}, prior=digest(old),
                operations=Counter(spec['operations']))
    # previousSelection and added retain their original compose71 accounting.
    spec['blend'] = dict(baseSelection=digest(path), baseRows=spec['rows'], baseSources=len(spec['sources']),
                         menu=original_menu, campaignOrder=list(campaigns), campaigns={},
                         weight='One per added decision, including STOP. No new explicit weight files.')
    return spec, menu


def shards(name, report):
    assert set(report['scenes']) == set(report['turns']) and report['scenes'], name
    for slug in sorted(report['scenes'], key=lambda x: int(x.removeprefix(name + '-'))):
        assert slug.startswith(name + '-') and slug.removeprefix(name + '-').isdigit(), slug
        yield slug, runs / slug / 'scene.jsonl', runs / 'mass38' / slug


def overlap(spec, reports):
    files, public = public_messages()
    reserved = set(read(logs / 'find39/split.json')['development']) | set(spec['excludedParents'])
    prior_exclusions = set()
    counts = defaultdict(Counter)
    decisions, finals = Counter(), Counter()
    hits = []
    for name, report in reports.items():
        for slug, scene, folder in shards(name, report):
            lock = read(folder / 'overlap.json')
            assert digest(scene) == report['scenes'][slug] == lock['accepted'], slug
            assert lock['rows'] == report['turns'][slug]
            for path, value in lock['development'].items():
                assert digest(web / path) == value, ('Development inputs changed', slug, path)
            blocked = set(lock['excludeParents'])
            prior_exclusions.update(blocked)
            present = set()
            i = 0
            for i, r in enumerate(lines(scene), 1):
                owner = r['parent']
                assert r['split'] == 'train' and owner, (slug, r['id'])
                present.add(owner)
                counts[owner][slug] += 1
                decisions[owner] += len(r['calls']) + 1
                finals[owner] += int(r.get('isFinal', True))
                for pos, step in enumerate([*r['history'], r], 1):
                    key = sha256(normalized(step['say']).encode()).hexdigest()
                    if key in public:
                        matches = [dict(file=f, row=j, message=n, textHash=h) for f,j,n,h in sorted(public[key])]
                        hits.append(dict(shard=slug, row=i, id=r['id'], family=owner, hash=key, cases=matches,
                                         textHash=sha256(step['say'].encode()).hexdigest(),
                                         historyRow=pos if step is not r else None))
            assert i == lock['rows'] and blocked <= present, (slug, blocked - present)
    blocked = {h['family'] for h in hits} | prior_exclusions | (reserved & counts.keys())
    # Only ask whether a newly blocked family already exists in the immutable
    # base. Its old messages are never screened again or filtered here.
    if blocked:
        for key in spec['sources']:
            for t in lines(runs / key / 'input4.jsonl'):
                assert t.get('parent') not in blocked, ('Development family in prior schedule', key, t['parent'])
    spec['excludedParents'] = sorted(set(spec['excludedParents']) | blocked)
    detail = {}
    for family in sorted(blocked):
        evidence = [i for i,h in enumerate(hits) if h['family'] == family]
        reason = 'whole visitor message in development' if evidence else 'previous development assignment'
        detail[family] = dict(reason=reason, hitIndices=evidence, turnsByShard=counts[family],
                              turns=counts[family].total(), decisions=decisions[family], situations=finals[family])
    spec['blend']['overlap'] = dict(files=files, distinctHashes=len(public), hits=hits,
        convention='Whole visitor messages including history. Collapse whitespace, casefold, UTF-8, SHA-256. '
                   'Row and message numbers start at one. Indices start at zero.',
        families=len(counts), turns=sum(c.total() for c in counts.values()), decisions=decisions.total(),
        situations=finals.total(), development=detail, selections={}, developmentRows={})


def turn_hash(t):
    # The multi-turn replay calls these fields start and after. A packed
    # scene distinguishes the digest of the state from the state itself.
    if 'start' in t:
        assert t['verified']
        before, after = t['start'], t['after']
    else:
        before, after = t['expectedStart'], t['afterDigest']
    return encoded([before, after, t['focus'], t['say'], t['syntax'], t['sourceOrder'],
                    t['calls'], t['reply'], t['replySyntax'], t['exchange']])


def verified_turns(name, report, reader, keys):
    """Bind every accepted row to a unique input plan and writer receipt."""
    folder = data / name
    allocation = read(folder / 'allocation.json')
    assert report['attempts'] == allocation['count'] == report['verified'] + sum(report['errors'].values())
    plans, hashed = {}, sha256()
    with gzip.open(folder / 'plans.jsonl.gz') as stream:
        for line in stream:
            hashed.update(line)
            plan = json.loads(line)
            assert plan['split'] == 'train' and plan['id'] not in plans and plan['key'] not in keys
            keys.add(plan['key'])
            kind = plan.get('category') or plan.get('scope') or plan['guide']['kind']
            plans[plan['id']] = (plan['key'], plan['family'], kind)
    assert hashed.hexdigest() == report['plans'] == allocation['sha256']
    assert len(plans) == report['attempts']
    assigned = list(lines(folder / 'assignments.jsonl'))
    assert len(assigned) == len(plans) == len({r['id'] for r in assigned})
    assert len(report['packets']) == (len(assigned) + 99) // 100
    hashed, expected = sha256(), {}
    order = lines(folder / 'order.jsonl')
    with gzip.open(folder / 'replayed/contrast.jsonl.gz') as stream:
        for i, (job, header) in enumerate(zip(order, report['packets'], strict=True)):
            assert header['reader'] == reader and header['plans'] == report['plans']
            group = assigned[i*100:i*100+100]
            location = data / 'backward31/subscription' / job['campaign']
            receipt = (location / f"part-{job['part']}.jsonl").read_bytes().strip()
            claim = read(location / f"sent-{job['part']}.json")
            assert claim['packet'] == job['request'] and claim['group'] == i
            assert sha256(receipt).hexdigest() == header['sourceHash']
            original = json.loads(receipt)
            packet = sha256()
            for a, uid in zip(group, original['ids'], strict=True):
                raw = next(stream)
                packet.update(raw)
                hashed.update(raw)
                trace = json.loads(raw)
                assert a['campaign'] == job['campaign'] and a['part'] == job['part']
                assert trace['id'] == a['id'] == uid
                key, family, kind = plans[uid]
                assert (a['key'], a['family']) == (key, family)
                if trace['accepted']:
                    assert trace['parent'] == family and trace['writer'] == original['model']
                    turns = [trace['row']] if 'row' in trace else trace['turns']
                    assert turns
                    expected[uid] = (family, kind, trace['writer'], [turn_hash(t) for t in turns])
            assert packet.hexdigest() == header['raw'], (name, i)
        assert not stream.read(1)
    assert hashed.hexdigest() == report['raw'] and len(expected) == report['verified']
    return expected


def packed(folder, menu):
    meta = read(folder / 'input4.json')
    assert meta['menu'] == menu, ('Different training menu', folder)
    assert meta['input'] == 'input4' and not meta['excluded']
    assert meta['overlap'] == digest(folder / 'overlap.json')
    assert meta['trace'] == digest(folder / 'input4.jsonl')
    with np.load(folder / 'input4.npz', allow_pickle=False) as z:
        assert len(z['lens']) == len(z['dev']) == meta['rows']
        assert not z['dev'].any() and 'mask' not in z
        gold = z['gold']
        assert len(gold) == meta['decisions']
        offsets = np.r_[0, np.flatnonzero(np.diff(gold[:, 0])) + 1, len(gold)]
        assert np.array_equal(gold[offsets[:-1], 0], np.arange(meta['rows']))
        assert np.array_equal(np.flatnonzero(gold[:, 2] == 0), offsets[1:] - 1)
        assert (gold[:, 2] >= 0).all() and (gold[:, 2] < len(menu['ops'])).all()
    return meta, gold, offsets


def subset(folder, keep, constants):
    """Keep whole examples in original order. Pointers within each turn are local."""
    with np.load(folder / 'input4.npz', allow_pickle=False) as z:
        old = {k:z[k] for k in z.files}
    assert keep.dtype == bool and len(keep) == len(old['lens']) and keep.any()
    part = {k:old[k][keep] for k in ('lens', 'memory', 'dev')}
    selected = old['gold'][keep[old['gold'][:, 0]]]
    row_ids = np.flatnonzero(keep)
    gold = part['gold'] = selected.copy()
    gold[:,0] = (keep.cumsum() - 1)[selected[:,0]]
    assert np.array_equal(row_ids[gold[:,0]], selected[:,0])
    assert np.array_equal(gold[:,1:], selected[:,1:])
    # Keep constants and only symbols reached by a retained row. Reindex
    # symbol IDs in wire, leaving local graph destinations and roles intact.
    wires = old['wire'][np.repeat(keep, old['lens'])]
    used = np.zeros(len(old['types']), bool)
    used[:constants+1] = True
    used[wires] = True
    part['wire'] = (used.cumsum() - 1)[wires].astype(wires.dtype)
    assert np.array_equal(np.flatnonzero(used)[part['wire']], wires)
    for key in ('types', 'sizes', 'vectors'):
        part[key] = old[key][used]
    terms = np.repeat(used, old['sizes'])
    for key in ('terms', 'atoms'):
        part[key] = old[key][terms]
    lengths = np.diff(old['offset'])
    part['edges'] = old['edges'][np.repeat(used, lengths)]
    part['offset'] = np.r_[0, lengths[used].cumsum()].astype(old['offset'].dtype)
    assert set(part) == set(old) and part['offset'][-1] == len(part['edges'])
    assert len(part['terms']) == part['sizes'].sum() and len(part['wire']) == part['lens'].sum()
    body = BytesIO()
    np.savez_compressed(body, **part)
    return body.getvalue(), len(gold)


def family_selection(scene, folder, menu, split):
    """Return a new sibling pack as bytes. Never change the original receipts."""
    meta, gold, offsets = packed(folder, menu)
    lock = read(folder / 'overlap.json')
    prior = set(lock['excludeParents'])
    blocked = {k for k,v in split['development'].items() if folder.name in v['turnsByShard']}
    assert prior <= blocked
    source = folder.relative_to(runs).as_posix()
    origin = dict(source=source, scene=scene.relative_to(runs).as_posix(), sceneHash=digest(scene),
                  trace=meta['trace'], packed=digest(folder/'input4.npz'), metadata=digest(folder/'input4.json'),
                  overlap=meta['overlap'])
    assert meta['accepted'] == origin['sceneHash'] == lock['accepted']
    assert meta['overlap'] == digest(folder/'overlap.json')
    keep = np.zeros(len(offsets)-1, bool)
    mapping, trace = bytearray(), bytearray()
    counts, writers, parents = Counter(), Counter(), set()
    n = history = contrasts = arguments = fixed = competitors = 0
    index = 0
    with scene.open('rb') as raw, (folder / 'input4.jsonl').open('rb') as records:
        for line_index, line in enumerate(raw):
            row = json.loads(line)
            owner = row['parent']
            remove = owner in blocked
            item = dict(sceneIndex=line_index, sceneHash=sha256(line).hexdigest(), family=owner, id=row['id'],
                        split='development' if remove else 'train', sourceIndex=None, traceHash=None, trainIndex=None)
            if remove:
                counts[owner] += 1
            if owner not in prior:
                entry = next(records)
                t = json.loads(entry)
                assert all(t[k] == row[k] for k in ('parent','id','writer'))
                assert t['input'] == encoded(row['syntax']) and t['labels'] == encoded(row['calls'])
                steps = gold[offsets[index]:offsets[index+1]]
                assert [menu['ops'][op] for op in steps[:,2]] == [c['type'] for c in row['calls']] + [None]
                item.update(sourceIndex=index, traceHash=sha256(entry).hexdigest())
                keep[index] = not remove
                index += 1
                if not remove:
                    item['trainIndex'] = n
                    n += 1
                    history += int(bool(row['history']))
                    parents.add(owner)
                    writers[t['writer']] += 1
                    trace.extend(entry)
                    contrasts += int(bool(t['candidates']))
                    for slot in t['candidates']:
                        arguments += 1
                        competitors += len(slot['others'])
                        fixed += int(len(slot['others']) == 1)
            mapping.extend((json.dumps(item, separators=(',',':'))+'\n').encode())
        assert index == len(keep) and not records.read(1)
    assert counts == {k:split['development'][k]['turnsByShard'][folder.name] for k in blocked}
    assert keep.sum() == n == lock['rows'] - counts.total()
    pack, decisions = subset(folder, keep, menu['constants'])
    mapping_hash = sha256(mapping).hexdigest()
    proof = dict(**origin, mapping=mapping_hash, trainingTurns=n, developmentTurns=counts.total(),
                 developmentByParent=counts, trainingDecisions=decisions,
                 trainTrace=sha256(trace).hexdigest(), trainPacked=sha256(pack).hexdigest())
    updated = dict(lock, excludeParents=sorted(blocked), selection=proof,
                   development={**lock['development'], **{'cases/'+p:h for p,h in split['files'].items()}})
    body = (json.dumps(updated, indent=2)+'\n').encode()
    revised = dict(meta, rows=n, decisions=decisions, withHistory=history, writer=writers, parents=len(parents),
                   rowsWithContrasts=contrasts, arguments=arguments, fixedCompetitor=fixed, competitors=competitors,
                   overlap=sha256(body).hexdigest(), trace=sha256(trace).hexdigest(), selection=proof)
    files = {'input4.npz':pack, 'input4.jsonl':bytes(trace), 'overlap.json':body,
             'source-indices.jsonl':bytes(mapping), 'input4.json':(json.dumps(revised, indent=2)+'\n').encode()}
    return files, proof


def extend(spec, menu, name, report, keys, ids):
    expected = verified_turns(name, report, spec['reader'], keys)
    authors = defaultdict(Author)
    author_ops = defaultdict(Counter)
    shards_by_parent, progress, finals = {}, Counter(), Counter()
    kinds, operations, histories, openings = Counter(), Counter(), Counter(), Counter()
    zone = {'connections86':'K', 'renames86':'R'}.get(name, name)
    split = spec['blend']['overlap']
    for slug, scene, folder in shards(name, report):
        if any(slug in family['turnsByShard'] for family in split['development'].values()):
            files, proof = family_selection(scene, folder, menu, split)
            folder = folder.with_name('blend86-' + slug)
            for filename, body in files.items():
                save(folder / filename, body)
            split['selections'][folder.name] = proof
            # Keep the development receipts readable with the schedule even
            # when the local tensor caches are not available to a reviewer.
            rows = map(json.loads, files['source-indices.jsonl'].splitlines())
            split['developmentRows'][slug] = [r for r in rows if r['split'] == 'development']
            assert len(split['developmentRows'][slug]) == proof['developmentTurns']
            del files, body
        key = folder.relative_to(runs).as_posix()
        assert key not in spec['sources']
        blocked = set(read(folder / 'overlap.json')['excludeParents'])
        meta, gold, offsets = packed(folder, menu)
        assert meta['accepted'] == report['scenes'][slug]
        trace = iter(lines(folder / 'input4.jsonl'))
        writers, parents = Counter(), set()
        number = history = 0
        for row in lines(scene):
            who, parent = row['writer'], row['parent']
            uid = row.get('situation', row['id'])
            family, kind, writer, turns = expected[uid]
            assert parent == family and who == writer
            assert shards_by_parent.setdefault(parent, slug) == slug, ('Split family', parent, slug)
            i = progress[uid]
            assert i < len(turns) and turn_hash(row) == turns[i], ('Replay differs', uid, i)
            progress[uid] += 1
            final = i + 1 == len(turns)
            assert row.get('isFinal', True) == final
            assert row['id'] not in ids, ('Repeated turn', row['id'])
            ids.add(row['id'])
            if parent in blocked:
                continue
            assert parent not in spec['excludedParents'], ('Retained development family', parent, slug)
            assert row.get('composeKnowledge', False) == (name == 'interleave88')
            assert row['sourceOrder'] and row['replySyntax']
            assert all(t['syntax'] and t['replySyntax'] for t in row['history'])
            t = next(trace)
            assert all(row[field] == t[field] for field in ('id','parent','writer'))
            assert t['turns'] == len(row['history']) and t['context']['condition'] == 'input4'
            assert t['input'] == encoded(row['syntax']) and t['after'] == row['afterDigest']
            assert t['labels'] == encoded(row['calls']) and t['prefix'] == len(row['calls']) - 1
            steps = gold[offsets[number]:offsets[number+1]]
            actual = [menu['ops'][code] or 'STOP' for code in steps[:, 2]]
            assert actual == [c['type'] for c in row['calls']] + ['STOP'], (key, number, actual)
            assert (t['step'], t['operation']) == tuple(steps[-2, 1:3])
            operations.update(actual)
            author_ops[who].update(actual)
            # One entry per actual supervised visitor turn, including earlier
            # turns of multi-message plans. Context-only openers are not labels.
            authors[who].add(dict(writer=who, accepted=True, category=kind, row=row), row['say'])
            openings[row.get('opening','board')] += 1
            histories[len(row['history'])] += 1
            kinds[kind] += 1
            finals[who] += int(final)
            writers[who] += 1
            parents.add(parent)
            number += 1
            history += bool(row['history'])
        assert next(trace, None) is None and number == meta['rows']
        assert history == meta['withHistory'] and writers == meta['writer'] and len(parents) == meta['parents']
        spec['sources'][key] = dict(rows=number, trace=meta['trace'], accepted=meta['accepted'],
            packed=digest(folder/'input4.npz'), overlap=meta['overlap'], metadata=digest(folder/'input4.json'),
            encoder=meta['encoder'], writer=name, zone=zone)

    assert progress == Counter({uid:len(e[3]) for uid,e in expected.items()})
    assert sum(report['turns'].values()) == progress.total()
    assert finals.total() == sum(1 for owner,*_ in expected.values() if owner not in spec['excludedParents'])
    n = operations['STOP']
    assert n == sum(a.n for a in authors.values()) == kinds.total() == histories.total()
    report_digest = digest(data / name / 'replayed/contrast.json')
    summary = dict(attempts=report['attempts'], verified=report['verified'], situations=finals.total(),
        families=len(set(shards_by_parent) - set(spec['excludedParents'])), turns=n,
        decisions=operations.total(), withHistory=n-histories[0], operations=dict(sorted(operations.items())),
        writers={w:a.n for w,a in sorted(authors.items())})
    spec['zones'][zone] = summary
    spec['finals'][name] = finals.total()
    spec['replayReports'][name] = report_digest
    spec['blend']['campaigns'][name] = dict(zone=zone, plans=report['plans'], raw=report['raw'],
        assignments=digest(data/name/'assignments.jsonl'), order=digest(data/name/'order.jsonl'),
        attemptsByError=report['errors'], excludedTurns=progress.total()-n, turnsByKind=dict(sorted(kinds.items())),
        historyLengths=dict(sorted(histories.items())), contexts=dict(sorted(openings.items())),
        authors={w:dict(a.report(),situations=finals[w],operations=dict(sorted(author_ops[w].items())))
                 for w,a in sorted(authors.items())})
    spec['operations'].update(operations)
    spec['rows'] += n
    spec['added'] += n
    spec['decisionsAdded'] += operations.total()
    print(name, finals.total(), 'situations', n, 'turns', operations.total(), 'decisions', flush=True)


def finish_split(spec):
    """Reconcile the exact four-cohort partition, including failed assignments."""
    blend = spec['blend']
    screen = blend['overlap']
    holds = screen['development']
    totals = {k:screen[k] for k in ('families','situations','turns','decisions')}
    dev = {k:sum(x[k] for x in holds.values()) for k in ('situations','turns','decisions')}
    dev['families'] = len(holds)
    train = {k:totals[k] - dev[k] for k in totals}
    zones = [spec['zones'][v['zone']] for v in blend['campaigns'].values()]
    assert sum(v['verified'] for v in zones) == totals['situations']
    assert sum(v['attempts'] for v in zones) == blend['plans']
    assert all(sum(v[k] for v in zones) == train[k] for k in ('turns','situations','decisions'))
    assert (train['turns'], train['decisions']) == (blend['added'], blend['decisionsAdded'])
    assert sum(v['excludedTurns'] for v in blend['campaigns'].values()) == dev['turns']
    mapped = Counter()
    for slug, proof in screen['selections'].items():
        mapped.update(proof['developmentByParent'])
        key = 'mass38/' + slug
        assert proof['source'] not in spec['sources']
        batch = spec['sources'][key]
        assert batch['trace'] == proof['trainTrace'] and batch['packed'] == proof['trainPacked']
        assert digest(runs / key / 'source-indices.jsonl') == proof['mapping']
    assert mapped == {parent:v['turns'] for parent,v in holds.items()}
    for hit in screen['hits']:
        assert any(row['id'] == hit['id'] and row['family'] == hit['family']
                   and row['sceneIndex'] == hit['row'] - 1 for row in screen['developmentRows'][hit['shard']])
    blend['split'] = dict(scope='New campaigns only. Use each assigned plan family (scene parent) once across campaigns.',
        indices='source-indices.jsonl in each selected sibling. SHA-256 covers the entire line including LF.',
        attempted=blend['plans'], rejected=blend['plans']-totals['situations'], verified=totals,
        train=train, development=dev, developmentParents=sorted(holds))
    print('blend86 new split', blend['split'], flush=True)


def assemble():
    spec, menu = base_schedule()
    reports = {name:read(data/name/'replayed/contrast.json') for name in campaigns}
    overlap(spec, reports)
    keys, ids = set(), set()
    before = sum(spec['operations'].values())
    for name, report in reports.items():
        extend(spec, menu, name, report, keys, ids)
    spec['missing'] = [op for op in menu['ops'][1:] if not spec['operations'][op]]
    spec['blend'].update(added=spec['rows']-spec['blend']['baseRows'],
                         decisionsAdded=spec['operations'].total()-before, plans=len(keys))
    finish_split(spec)
    assert read(logs/'compose71/schedule.json')['rows'] + spec['added'] == spec['rows']
    assert sum(v['turns'] for v in spec['zones'].values()) == spec['added']
    assert sum(v['decisions'] for v in spec['zones'].values()) == spec['decisionsAdded']
    verify(spec)


if __name__ == '__main__':
    assemble()
