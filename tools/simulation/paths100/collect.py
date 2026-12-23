"""Audit authored paths and preserve both training representations and rejected records."""
import argparse
from collections import Counter, defaultdict
from contextlib import ExitStack
import gzip
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from clauses99 import collect as common
from clauses99.collect import (blend, checked, control, control_hash, digest, document, encoded, fold,
                               lanes, line, logs, read, root, runs, sha, verify_files)

stage = 'paths100'
source = blend.data / stage
archive = source / 'replay'
derived = source / 'recovered'
campaigns = ('opuspaths100', 'sonnetpaths100', 'haikupaths100')
owner = blend.data / 'backward31/subscription'
folder = logs / stage
selection = folder / 'collection.json'
work = runs / stage
shards = [f'{stage}-{lane}-{i}' for lane in lanes for i in range(5)]
original = '1bf243c37e496de2c66fd6e0359cbaaa36bae9e026974ffda427a1add70a8a31'


def implementation():
    return {**common.implementation(), **{'tools/simulation/paths100/' + name: digest(here / name)
                                          for name in ('collect.py', 'submitted.mjs', 'assign.mjs', 'unsent.mjs')}}


def shard(parent, lane):
    return f'{stage}-{lane}-{int(sha(parent.encode())[:8], 16) // 5 % 5}'


def metadata():
    assert digest(control) == control_hash and digest(source / 'manifest.json') == original
    manifest = read(source / 'manifest.json')
    assert manifest['stage'] == stage and manifest['forced'] and not manifest['policyInference']
    assert not manifest['preview'] and manifest['split'] == 'train'
    verify_files(source, manifest['files'])
    verify_files(here, manifest['own'])
    for name, token in manifest['dependencies'].items():
        path = blend.data / 'lookup41/plans45.jsonl.gz' if name == 'lookup41' else here.parent / 'pairs96' / name
        assert digest(path) == token, name
    roster = read(source / 'roster.json')
    assert roster['archives']['clauses99/plans.jsonl.gz']['sha256'] == digest(common.source / 'plans.jsonl.gz')
    eligible, prior = common.themes(roster)
    allocation = read(source / 'allocation.json')
    assert not allocation['preview'] and allocation['count'] == 10000 and allocation['packets'] == 100
    assert allocation['roster'] == digest(source / 'roster.json')
    entries = list(blend.lines(source / 'assignments.jsonl'))
    order = list(blend.lines(source / 'order.jsonl'))
    registry = read(source / 'writers.json')
    original_dir = source / 'initial-unsent'
    verify_files(original_dir, read(original_dir / 'manifest.json')['files'])
    assert registry['initial'] == digest(original_dir / 'manifest.json')
    assert registry['plans'] == allocation['sha256'] and registry['index'] == encoded(entries)
    assert registry['order'] == encoded(order) and registry['script'] == digest(here / 'assign.mjs')
    assert registry['installer'] == digest(here / 'unsent.mjs') and registry['n'] == len(entries) == 10000
    assert registry['counts'] == dict(zip(campaigns, [34, 33, 33], strict=True))
    batches = {c: list(blend.lines(owner / c / 'inputs.jsonl')) for c in campaigns}
    for c, packets in batches.items():
        assert len(packets) == registry['counts'][c]
        assert encoded(packets) == read(owner / c / 'allocation.json')['inputs']
    initial = blend.lines(original_dir / 'opuspaths100/inputs.jsonl')
    assert len(order) == 100
    for i, (job, first) in enumerate(zip(order, initial, strict=True)):
        campaign, part = campaigns[i % 3], i//3
        packet = batches[campaign][part]
        assert dict(packet, i=i) == first
        assert job == dict(campaign=campaign, part=part, request=encoded(packet)) and packet['i'] == part
        group = entries[i*100:(i+1)*100]
        assert [e['id'] for e in group] == packet['ids'] and len({e['family'] for e in group}) == 100
    return eligible, prior, entries, registry


def plans(eligible, entries, registry):
    raw_hash = sha256()
    programs, semantics, args = set(), set(), set()
    usage, sizes = Counter(), Counter()
    with gzip.open(source / 'plans.jsonl.gz') as raw, gzip.open(source / 'choices.jsonl.gz') as choices:
        for i, (body, decision, assignment) in enumerate(zip(raw, choices, entries, strict=True)):
            raw_hash.update(body)
            p, c = json.loads(body), json.loads(decision)
            family = p['family']
            assert p['id'] == f'paths100-{i:05d}' and p['zone'] == stage and p['split'] == 'train'
            assert assignment == dict(id=p['id'], key=p['program'], family=family,
                                      campaign=campaigns[(i//100) % 3], part=i//300)
            assert all(c[k] == p[k] for k in ('id', 'family', 'seed', 'arguments', 'program', 'semantic'))
            assert c['index'] == i and c['packet'] == i//100
            assert p['seed'] == encoded([stage, i, family, c['attempt']])
            assert c['state'] == encoded([p['scene'], p['focus']])
            assert p['context']['topic'] == eligible[family]['setting']
            names = set(eligible[family]['labels'])
            assert all(o['label'] in names for o in p['scene']['objects'] if o['kind'] == 'node')
            assert all(v['label'] in names for v in p['context']['vertices'])
            whole, = p['trail']
            assert len(p['steps']) == len(p['goals'])
            assert p['key'] == p['program'] == encoded([p['scene'], p['focus'], [whole['calls']]])
            assert p['arguments'] == encoded([[c['type'], sorted(c['args'].items())] for c in whole['calls']])
            for tx in [whole, *p['steps']]:
                assert tx['calls'] == [a for intent in tx['intents'] for a in intent['calls']]
                assert len(tx['proof']['targets']) == len(tx['calls'])+1 and tx['proof']['targets'][-1][1] == 0
            for k in ('focus', 'effect'):
                assert p['steps'][-1][k] == whole[k]
            # A node created in a previous part needs a lookup there but
            # can be referenced directly in the intact transaction.
            assert [a for a in whole['calls'] if a['type'] != 'tool.draw-find'] == [
                a for tx in p['steps'] for a in tx['calls'] if a['type'] != 'tool.draw-find']
            programs.add(p['program'])
            semantics.add(p['semantic'])
            args.add(p['arguments'])
            usage[family] += 1
            sizes[len(p['goals'])] += 1
            yield p
    assert raw_hash.hexdigest() == registry['plans']
    assert len(programs) == len(semantics) == 10000 and len(args) == 8001
    assert usage == read(source / 'families.json') and set(usage) == set(eligible)
    assert sizes[1] == 5000 and sizes.total() == 10000


def submissions(parts):
    # Restore writer receipts, including the same JSON-only repairs, without
    # importing the language reader or executing any user-supplied code.
    raw = subprocess.check_output(['node', here / 'submitted.mjs', *map(str, parts)], cwd=root,
                                  env={**os.environ, 'SOP_LLM_DATASET': str(root.parent / 'sop-llm-dataset')})
    restored = list(map(json.loads, raw.splitlines()))
    assert [r['part'] for r in restored] == list(parts)
    for r in restored:
        i = r['writerPart']
        assert r['part']//3 == i and r['campaign'] == campaigns[r['part'] % 3]
        assert r['claim'] == digest(owner / r['campaign'] / f'sent-{i}.json')
        assert r['file'] == digest(owner / r['campaign'] / f'part-{i}.jsonl')
    # A complete alternate proof may supply the original 100 literals from
    # an otherwise empty packet. Keep raw packet identity and counts intact.
    recoveries = {r['part']: r for r in restored if (derived / f"part-{r['part']}.json").exists()}
    if recoveries:
        raw = subprocess.check_output(['node', here / 'repair2.mjs', *map(str, recoveries)], cwd=root,
                                      env={**os.environ, 'SOP_LLM_DATASET': str(root.parent / 'sop-llm-dataset')})
        for i, proof in zip(recoveries, map(json.loads, raw.splitlines()), strict=True):
            author = recoveries[i]
            assert not author['items'] and proof['part'] == i and len(proof['items']) == 100
            assert proof['tools'] == read(archive / f'part-{i}.json')['tools']
            author.update(items=proof['items'], recovery=proof['recovery'])
    return restored


def verify_remark(plan, r, say):
    assert r.get('say') == say and len(plan['goals']) == r['goals'] == 1 and not r['parts']
    t = r['whole']
    ok = bool(t.get('verified'))
    assert r['verified'] == dict(whole=ok, pieces=ok, boundaries=ok)
    if not ok:
        assert r.get('error') or t['error']
        return
    assert not r.get('error') and not t.get('error') and not r['mentions'][0]['absent']
    assert r['cuts'] == [] and r['reading']['say'] == say.strip() and '|||' not in say
    turn = t['result']
    assert all(turn[k] == r['reading'][k] for k in ('say', 'syntax', 'sourceOrder'))
    assert turn['syntax'] and turn['sourceOrder'] and turn['reply'] and turn['replySyntax']
    assert turn['calls'] == t['calls'] == plan['trail'][0]['calls'] == [
        dict(type='tool.dialog-reply', args=dict(choice='speech.ack', source='user'))]
    assert t['context']['condition'] == 'input4' and not t['context']['turns'] and not t['context']['history']
    assert not t['queries'] and len(t['targets']) == 2 and t['targets'][0][1] > 0 and t['targets'][1][1] == 0
    receipt, = t['receipts']
    assert receipt['type'] == 'tool.dialog-reply' and receipt['position'] == 1
    assert not receipt.get('issue') and not receipt.get('resolution')
    assert turn['scene'] == plan['scene'] and turn['focus'] == plan['focus'] == plan['trail'][0]['focus']
    assert turn['afterDigest'] == plan['trail'][0]['effect']
    assert turn['expectedStart'] == t['expectedStart']
    assert len(bytes.fromhex(turn['exchange'])) == len(bytes.fromhex(turn['expectedStart'])) == 32


def records(stream, restored, headers, reader):
    tools = None
    for author in restored:
        part = author['part']
        path_root = derived if 'recovery' in author else archive
        path = path_root / f'part-{part}.json'
        data = path_root / f'part-{part}.jsonl.gz'
        header = read(path)
        assert header['reader'] == reader and header['records'] == 100
        assert all(header[k] == v for k, v in author.items() if k != 'items')
        if path_root == derived:
            assert len(header['recovery']['literals']) == 100
            version = header['recovery']['method']
            names = {'paths100-json-envelope-v1': ('repair', 'recover'),
                     'paths100-json-envelope-v2': ('repair', 'repair2', 'recover2')}[version]
            assert set(header['extraTools']) == {'tools/simulation/paths100/' + k + '.mjs' for k in names}
            verify_files(root, header['extraTools'])
        if tools is None:
            tools = header['tools']
            assert all(f'tools/simulation/paths100/{name}.mjs' in tools for name in ('submitted', 'replay', 'assign'))
            assert 'tools/simulation/clauses99/transaction.mjs' in tools
            verify_files(root, tools)
        assert header['tools'] == tools and header['compressed'] == digest(data)
        raw = gzip.decompress(data.read_bytes())
        assert sha(raw) == header['raw'] and raw.endswith(b'\n')
        counts = dict(whole=0, pieces=0, boundaries=0)
        errors = Counter()
        for j, (body, say) in enumerate(zip(raw.splitlines(), common.messages([author]), strict=True)):
            p, row = next(stream), json.loads(body)
            assert row['id'] == p['id'] == f'paths100-{part*100+j:05d}'
            assert row['parent'] == p['family'] and row['program'] == p['program']
            if p['context']['kind'] == 'remark':
                verify_remark(p, row, say)
            else:
                common.verify_record(p, row, say)
            for key in counts:
                counts[key] += row['verified'][key]
            reason = row.get('error') or row['whole'].get('error') or next(
                (t['error'] for t in row['parts'] if t.get('error')), None)
            if reason:
                errors[reason] += 1
            yield p, row, author['writer'], part, j, sha(body)
        assert header['counts'] == counts and header['errors'] == errors
        headers.append(dict(part=part, campaign=author['campaign'], writerPart=author['writerPart'], stream=path_root.name,
                            writer=author['writer'], claim=author['claim'], receipt=author['file'],
                            header=digest(path), raw=header['raw'], compressed=header['compressed'],
                            sourceHash=author['sourceHash'], request=author['request'], counts=counts))
        if path_root == derived:
            headers[-1].update(original=header['recovery']['original'], patches=header['recovery']['patches'],
                               extraTools=header['extraTools'], originalCounts=read(archive / path.name)['counts'])
    assert next(stream, None) is None


def install(staging, relative, check):
    tokens = {name: digest(staging / name) for name in relative}
    for name, token in tokens.items():
        path = runs / name
        if check or path.exists():
            assert digest(path) == token, ('Different frozen output', path)
    for name in relative:
        path = runs / name
        if not check and not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            with (staging / name).open('rb') as src, path.open('xb') as dst:
                shutil.copyfileobj(src, dst)
    return tokens


def collect(check=False, probe=None, probe_tag='verified'):
    pins = implementation()
    base = read(control)
    eligible, prior, assigned, registry = metadata()
    stream = plans(eligible, assigned, registry)
    if probe is None:
        tag, groups, destination = stage, shards, selection
        restored = submissions(range(100))
    else:
        assert 0 <= probe < 100
        assert probe_tag.isalnum()
        tag = f'{stage}/probe-{probe}-{probe_tag}-sources'
        groups, destination = lanes, runs / tag / 'probe.json'
        stream = iter([p for i, p in enumerate(stream) if i//100 == probe])
        assigned = assigned[probe*100:(probe+1)*100]
        restored = submissions([probe])
    lock = common.overlap(assigned, restored, prior)
    other = common.selection
    lock['earlier'] = None
    if probe is None and other.exists():
        lock['earlier'] = dict(collection=digest(other), excludedParents=read(other)['excludedParents'])
    blocked = set(lock['excludeParents'])
    if lock['earlier']:
        blocked.update(set(lock['earlier']['excludedParents']) - prior)
    lock['publicHits'] = len(lock['hits'])
    lock['publicRows'] = len({item['id'] for item in lock['hits']})
    lock['publicFamilies'] = len(lock['excludeParents'])
    lock['priorExposure'] = Counter()
    if probe is None:
        for key in base['sources']:
            for trace in blend.lines(runs / key / 'input4.jsonl'):
                if trace.get('parent') in eligible:
                    lock['priorExposure'][trace['parent']] += 1
    headers, totals = [], Counter()
    counts, conditions = defaultdict(Counter), defaultdict(Counter)
    families = defaultdict(Counter)
    ops = {k: Counter() for k in groups}
    seen = {k: set() for k in groups}
    text = {s: {k: Counter() for k in (*lanes, 'boundaries')} for s in ('train', 'development')}
    files = {g: f'{tag}/{g}.jsonl' if probe is not None else f'{g}/scene.jsonl' for g in groups}
    parts = {k: f'{tag}/{k}' for k in ('boundaries.jsonl.gz', 'ledger.jsonl.gz', 'overlap.json')}
    with TemporaryDirectory(prefix='paths100-collect.', dir=runs) as tmp:
        staging = Path(tmp)
        for name in [*files.values(), *parts.values()]:
            (staging / name).parent.mkdir(exist_ok=True, parents=True)
        with ExitStack() as stack:
            def compressed(name):
                output = stack.enter_context((staging / parts[name]).open('xb'))
                return stack.enter_context(gzip.GzipFile(filename='', fileobj=output, mode='wb', mtime=0))

            labels = compressed('boundaries.jsonl.gz')
            ledger = compressed('ledger.jsonl.gz')
            scenes = {g: stack.enter_context((staging / name).open('xb')) for g, name in files.items()}
            for item in records(stream, restored, headers, base['reader']):
                p, r, writer, packet, pos, receipt = item
                parent, flags = p['family'], r['verified']
                split = fold(parent)
                role = 'quarantine' if parent in blocked else split
                ctx = p['context']
                length = len(p['trail'][0]['calls'])
                totals.update(flags)
                categories = (ctx['kind'], 'layout-' + ctx['layout'], 'calls-' + str(length),
                              'graph-' + ctx['graph'], 'campaign-' + campaigns[packet % 3])
                for metric in [families[parent], counts[role], *(conditions[k] for k in categories)]:
                    metric['requests'] += 1
                    metric.update(flags)
                    if flags['pieces'] and r['goals'] > 1:
                        metric['pieceRows'] += r['goals']
                        metric['withHistory'] += r['goals']-1
                ledger.write(line(dict(id=p['id'], parent=parent, program=p['key'], packet=packet,
                                       packetIndex=pos, receipt=receipt, writer=writer, fold=split,
                                       quarantine=parent in blocked, goals=r['goals'], verified=flags,
                                       stream='recovered' if 'recovery' in restored[packet if probe is None else 0] else 'replay',
                                       kind=ctx['kind'], layout=ctx['layout'], graph=ctx['graph'], calls=length)))
                if role == 'quarantine':
                    continue
                if flags['boundaries']:
                    labels.write(line(common.boundary(p, r)))
                    text[split]['boundaries'][sha(blend.normalized(r['reading']['say']).encode())] += 1
                    counts[role]['cuts'] += len(r['cuts'])
                    counts[role]['gaps'] += len(r['reading']['sourceOrder'])-1
                for scene in common.scenes(*item):
                    lane = scene['kind']
                    text[split][lane][sha(blend.normalized(scene['say']).encode())] += 1
                    if split != 'train':
                        continue
                    key = lane if probe is not None else shard(parent, lane)
                    scenes[key].write(line(scene))
                    seen[key].add(parent)
                    ops[key].update(c['type'] for c in scene['calls'])
                    ops[key]['STOP'] += 1
        assert pins == implementation()
        assert sum(c['requests'] for c in counts.values()) == len(assigned) == len(headers)*100
        lock['internalOverlap'] = {}
        for a, train in text['train'].items():
            for b, dev in text['development'].items():
                shared = train.keys() & dev.keys()
                lock['internalOverlap'][a + '/' + b] = dict(distinct=len(shared), train=sum(train[k] for k in shared),
                                                            development=sum(dev[k] for k in shared))
        (staging / parts['overlap.json']).write_bytes(document(lock))
        hashes = install(staging, [*parts.values(), *files.values()], check)
    grouped = {g: dict(rows=ops[g]['STOP'], decisions=ops[g].total(), operations=ops[g], families=len(seen[g]),
                       accepted=hashes[files[g]], lane=g if probe is not None else g.split('-')[1]) for g in groups}
    train = counts['train']
    rows = train['whole'] + train['pieceRows']
    assert rows == sum(g['rows'] for g in grouped.values())
    fixed = {name: digest(source / name) for name in ('manifest.json', 'assignments.jsonl', 'order.jsonl',
                                                     'writers.json', 'initial-unsent/manifest.json')}
    fixed.update(read(source / 'manifest.json')['files'])
    raw_verified = Counter()
    for head in headers:
        raw_verified.update(head.get('originalCounts', head['counts']))
    record = dict(stage=stage, campaigns=campaigns, probe=probe, forced=True, policyInference=False, sourceFiles=fixed,
                  writerFiles={c+'/'+k: digest(owner / c / k) for c in campaigns for k in ('inputs.jsonl', 'allocation.json')},
                  control=control_hash,
                  plans=registry['plans'], reader=base['reader'], menu=base['menu'], header=blend.original_menu,
                  implementation=pins, packets=headers, tools=read(archive / f"part-{headers[0]['part']}.json")['tools'],
                  outputs=hashes, shards=grouped, verified=totals, rawVerified=raw_verified,
                  recoveredPackets=[h['part'] for h in headers if h['stream'] == 'recovered'],
                  counts=dict(counts, attempts=len(assigned)),
                  conditions=conditions, families=dict(sorted(families.items())), publicHits=lock['publicHits'],
                  publicRows=lock['publicRows'], publicFamilies=lock['publicFamilies'], internalOverlap=lock['internalOverlap'],
                  inheritedTrainingRows={k: n for k, n in lock['priorExposure'].items() if k in blocked},
                  developmentParents=sorted(p for p in families if fold(p) == 'development'),
                  excludedParents=sorted(prior | blocked), rows=rows)
    token = checked(destination, document(record), check)
    print(tag, dict(counts), 'public hits', lock['publicHits'], 'quarantined families', len(blocked), token, flush=True)
    return record, lock


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    detail = parser.add_mutually_exclusive_group()
    detail.add_argument('--check', action='store_true')
    detail.add_argument('--probe', type=int)
    args = parser.parse_args()
    collect(args.check, args.probe)
