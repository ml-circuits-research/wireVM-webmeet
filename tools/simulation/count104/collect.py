"""Bind preassigned quantity plans, receipt bytes and complete VM outcomes by family."""
from collections import Counter, defaultdict
import gzip
import json
from pathlib import Path
import subprocess
import sys

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from clauses99 import collect as common
from clauses99.collect import (blend, checked, control, control_hash, digest, document, encoded, fold,
                              line, logs, read, root, runs, sha, verify_files)
from quantity100.adapter import contract, menu_digest, overlay_digest

stage = 'count104'
campaigns = ('opuscount104', 'sonnetcount104', 'haikucount104')
work, out = runs / stage, logs / stage
source = blend.data / stage
assigned = blend.data / 'backward31/subscription'
overlay = runs / 'quantity100/pairs96'
shards = tuple(f'{stage}-{i}' for i in range(3))
collection = out / 'collection.json'
plan_manifest = '7284d13de704199dd5114df2384acbfa0cfde28ad8e577210788307b05f33178'
writer_manifest = 'cb80793b2e6756235e9bc787071cefe702fab5bdbc7a29c77c3c65dc8aa72d9e'


def assets():
    assert digest(control) == control_hash
    assert digest(overlay / 'menu.json') == menu_digest and digest(overlay / 'overlay.json') == overlay_digest
    info, projection = read(overlay / 'menu.json'), read(overlay / 'overlay.json')
    assert projection['parent'] == control_hash and projection['complete'] and projection['menu'] == menu_digest
    assert projection['contract'] == contract == info['menu']['dataset'] == encoded(info['checks'])
    assert info['baseline'] == read(runs / 'mass38/order74-A-opus/input4.json')['menu']
    base = read(control)
    assert base['menu'] == digest(logs / 'product38/menu.json')
    assert base['reader']['bundle'] == digest(root.parent / 'soplang-nlu/portableLib/dist/soplang-nlu.mjs')
    assert base['reader']['model'] == digest(root.parent / 'nlu-demo/docs/build/nlu/rvss.zip')
    return base, info


def restored(parts):
    js = """
import {registry} from './tools/simulation/count104/submitted.mjs'
const {receipt}=registry()
for(const part of process.argv.slice(1))console.log(JSON.stringify(receipt(Number(part))))
"""
    raw = subprocess.check_output(['node', '--input-type=module', '-e', js, *map(str, parts)], cwd=root)
    packets = list(map(json.loads, raw.splitlines()))
    for part, r in zip(parts, packets, strict=True):
        assert r and r['part'] == part and r['campaign'] == campaigns[part % 3] and r['writerPart'] == part//3
        path = assigned / r['campaign']
        assert r['file'] == digest(path / f"part-{part//3}.jsonl")
        assert r['claim'] == digest(path / f"sent-{part//3}.json")
    return packets


def metadata(base, info):
    assert digest(source / 'manifest.json') == plan_manifest and digest(source / 'writers.json') == writer_manifest
    m, w = read(source / 'manifest.json'), read(source / 'writers.json')
    assert w['manifest'] == plan_manifest and w['script'] == digest(here / 'assign.mjs')
    assert m['forced'] and not m['policyInference'] and m['quantity'] == info['checks'] and m['menu'] == contract
    # Planning ran on the isolated pre-integration VM. The replay headers pin
    # the newly integrated VM separately. Neither revision rewrites the other.
    verify_files(source, m['files'])
    for name, token in w['files'].items():
        assert digest((assigned if '/' in name else source) / name) == token
    roster = read(source / 'roster.json')
    eligible, prior = common.themes(roster)
    assert set(base['excludedParents']) <= prior
    entries = list(blend.lines(source / 'assignments.jsonl'))
    assert len(entries) == 3000 and w['index'] == encoded(entries)
    raw = gzip.decompress((source / 'plans.jsonl.gz').read_bytes())
    assert sha(raw) == w['plans'] == read(source / 'allocation.json')['sha256']
    plans = list(map(json.loads, raw.splitlines()))
    for i, (p, e) in enumerate(zip(plans, entries, strict=True)):
        family = p['family']
        assert e == dict(id=p['id'], key=p['key'], family=family, campaign=campaigns[i//100%3], part=i//300)
        assert p['id'] == f'count104-{i:04d}' and p['fold'] == fold(family) and p['split'] == 'train'
        assert p['context']['topic'] == eligible[family]['setting']
        assert p['key'] == encoded([p['scene'], p['focus'], [p['trail'][0]['calls']]])
        assert p['semantic'] and p['program'] == encoded([p['scene'], p['trail'][0]['calls']])
    for key in ('key', 'semantic', 'program'):
        assert len({p[key] for p in plans}) == 3000
    return entries, plans, prior


def validate(p, r, say, info):
    assert r['id'] == p['id'] and r['parent'] == p['family'] and r['program'] == p['key']
    assert r['say'] == say and r['kind'] == p['context']['kind'] and r['fold'] == p['fold']
    assert r['goals'] == len(p['goals']) and r['verified']['mentions'] == r.get('mentions', {}).get('complete', False)
    t = r['whole']
    if not r['verified']['whole']:
        assert r['error'] == t['error'] and r['phase'] and not t.get('verified')
        return
    assert t['verified'] and not r.get('error') and r['mentions']['goals']
    u, row, menu = p['trail'][0], t['result'], info['menu']
    assert t['witnessEffect'] == u['effect']
    assert row['calls'] == t['calls'] and row['expectedStart'] == t['expectedStart']
    assert all(row[k] == r['reading'][k] for k in ('say', 'syntax', 'sourceOrder'))
    assert row['say'] == say and row['scene'] == p['scene'] and row['focus'] == p['focus']
    assert row['reply'] and row['replySyntax'] and row['sourceOrder']
    for k in ('afterDigest', 'expectedStart', 'exchange'):
        assert len(bytes.fromhex(row[k])) == 32
    assert t['context']['condition'] == 'input4' and t['context']['turns'] == [] and not t['context']['history']
    assert t['decisions'] == len(t['targets']) == len(r['whole']['calls'])+1 and t['targets'][-1][1] == 0
    assert all(v == -1 for v in t['targets'][-1][2:])
    for i, (g, call, step, receipt, target) in enumerate(zip(
            p['goals'], t['calls'], u['proof']['steps'], t['receipts'], t['targets'][:-1], strict=True)):
        assert menu['ops'][target[1]] == receipt['type'] == call['type'] == u['calls'][i]['type']
        assert receipt['position'] == i+1 and not receipt.get('issue')
        if g['kind'] == 'remark':
            assert r['mentions']['existing'] and not t['bindings'] and not step['created']
            assert call['args'] == {'choice':'speech.ack', 'source':'user'}
            continue
        link = t['bindings'][i]
        assert link['goal'] == i and link['pointer'] == link['wire']['id'] == call['args']['name']
        assert link['type'] == link['wire']['type'] and link['address'] == target[2]
        if g['kind'] == 'name':
            assert call == u['calls'][i] and link['type'] == 'vm.value' and not receipt.get('resolution')
            assert next(v for k, _, v in link['wire']['slots'] if k == 'text') == g['label']
        else:
            assert g['kind'] == 'count' and link['type'] == 'vm.num'
            selected, = [q for q in t['numbers'] if q['proof']['quantity'] == g['value']]
            proof = selected['proof']
            assert selected['plannedRoles'] == ['quantity'] and len(selected['spans']) == 1
            assert selected['text'].casefold() == g['text'].casefold() and proof['source'] == g['form']
            assert selected['address'] == link['address'] and proof['id'] == link['pointer']
            assert receipt['resolution']['proof'] == proof and receipt['resolution']['pointer'] == proof['id']
            assert receipt['resolution']['created'] == step['created'] and len(step['created']) == g['value']


def coverage(p, r):
    """Count actual available alternatives independently of admission."""
    t = r['whole']
    options = t.get('numbers', [])
    pair = t.get('opportunity', {})
    admitted = r['verified']['whole']
    paired = pair.get('both', False)
    if pair:
        primary = sum(opt['proof']['quantity'] == p['context']['value'] for opt in options)
        assert primary == pair['quantities']
        assert paired == (primary == 1 and len(pair['names']) == 1)
    assert not admitted or pair
    stats = dict(attempts=1, read=bool(r.get('reading')), **r['verified'], both=all(r['verified'].values()),
                 pairAvailable=paired, multipleNumbers=len(options) > 1,
                 plannedMultiple=len(p['context']['numbers']) > 1, projection='numbers' in t,
                 options=len(options), wholePairs=admitted and paired,
                 wholeMultiple=admitted and len(options) > 1, wholeOptions=len(options) if admitted else 0)
    return {k:int(v) for k, v in stats.items()}


def alternatives(r):
    # Roles compare typed identity and surface to the original plan. A title
    # digit may be an extra projected option without a stand-alone span.
    t = r['whole']
    result = Counter()
    chosen = {b['address'] for b in t.get('bindings', []) if b['type'] == 'vm.num'}
    for q in t.get('numbers', []):
        roles = q['plannedRoles']
        label = roles[0] if len(roles) == 1 else ('several' if roles else 'unassigned')
        span = 'single' if len(q['spans']) == 1 else ('repeated' if q['spans'] else 'absent')
        status = 'selected' if q['address'] in chosen else 'unused'
        result['/'.join((label, q['proof']['source'], span, status))] += 1
    if r['verified']['whole']:
        assert len(chosen) == int(r['kind'] == 'count')
        assert sum(n for key, n in result.items() if key.endswith('/selected')) == len(chosen)
    return result


def replay_rows(plans, packets, folder, base, info, headers, tools, probe):
    for packet in packets:
        i = packet['part']
        path = folder / f'part-{i}.json'
        data = folder / f'part-{i}.jsonl.gz'
        h = read(path)
        assert all(h[k] == v for k, v in packet.items() if k != 'items')
        assert h['records'] == 100 and h['reader'] == base['reader'] and h['quantity'] == info['checks']
        assert h['forced'] and not h['policyInference'] and h['probe'] == probe and h['menu'] == contract
        if not tools:
            tools.update(h['tools'])
            verify_files(root, tools)
        assert tools == h['tools']
        assert digest(data) == h['compressed']
        raw = gzip.decompress(data.read_bytes())
        assert sha(raw) == h['raw']
        rows = list(map(json.loads, raw.splitlines()))
        assert len(rows) == 100
        actual, groups = Counter(), defaultdict(Counter)
        for j, (r, say) in enumerate(zip(rows, common.messages([packet]), strict=True)):
            p = plans[100*i+j]
            validate(p, r, say, info)
            stats = coverage(p, r)
            actual.update(stats)
            groups[r['kind']].update(stats)
            yield p, r, i, j, packet['writer'], h['sourceHash'], stats
        fields = ('attempts', 'read', 'whole', 'mentions', 'both', 'pairAvailable', 'multipleNumbers')
        assert h['counts'] == {name: actual[name] for name in fields}
        assert h['byKind'] == {k:{name: v[name] for name in fields} for k, v in groups.items()}
        headers.append(dict(part=i, header=digest(path), compressed=h['compressed'], raw=h['raw'],
                            file=h['file'], claim=h['claim'], writer=h['writer'], request=h['request'],
                            sourceHash=h['sourceHash'], counts=h['counts']))


def collect(check=False, probe=None, location=None, folder=None):
    base, info = assets()
    entries, plans, prior = metadata(base, info)
    parts = list(range(30)) if probe is None else [probe]
    packets = restored(parts)
    subset = [entries[t*100+j] for t in parts for j in range(100)]
    lock = common.overlap(subset, packets, prior)
    blocked = set(lock['excludeParents'])
    lock['publicRows'] = len({hit['id'] for hit in lock['hits']})
    lock['publicFamilies'] = len(blocked)
    lock['priorExposure'] = Counter()
    families = {a['family'] for a in subset}
    if probe is None:
        for key in base['sources']:
            for t in blend.lines(runs / key / 'input4.jsonl'):
                if t.get('parent') in families:
                    lock['priorExposure'][t['parent']] += 1
    headers, tools = [], {}
    archive = folder or source / 'replay'
    valid = replay_rows(plans, packets, archive, base, info, headers, tools, archive != source/'replay')
    scenes = {s: [] for s in (shards if probe is None else ['whole'])}
    totals = defaultdict(Counter)
    by_type = defaultdict(Counter)
    candidates = defaultdict(Counter)
    labels = defaultdict(Counter)
    errors, ledger = Counter(), []
    for p, r, packet, index, writer, receipt, stats in valid:
        parent, kind = p['family'], r['kind']
        role = 'quarantine' if parent in blocked else p['fold']
        tag = f'{kind}/{p["context"]["form"]}/' + ('empty' if p['context']['blank'] else 'occupied')
        for group in (totals[role], totals['all'], by_type[role+'/'+tag],
                      by_type[role+'/'+kind], by_type[role+'/'+writer]):
            group.update(stats)
        accepted = r['verified']['whole']
        option_group = role + ('/whole/' if accepted else '/rejected/') + kind
        candidates[option_group].update(alternatives(r))
        if not accepted:
            errors[r['phase']+'/'+r['error']] += 1
        rec = dict(id=p['id'], parent=parent, kind=kind, fold=p['fold'], role=role, packet=packet,
                   index=index, writer=writer, receipt=receipt, program=p['key'], verified=r['verified'],
                   error=r.get('error'), phase=r.get('phase'), opportunity=r['whole'].get('opportunity'))
        if accepted:
            t = r['whole']
            rec.update(numbers=t['numbers'], bindings=t['bindings'], witnessEffect=t['witnessEffect'])
            if role != 'quarantine':
                code = sha(blend.normalized(r['say']).encode())
                labels[role][code] += 1
            if role == 'train':
                row = dict(t['result'], id=p['id']+'-whole-0', situation=p['id'], parent=parent, split='train',
                           kind='whole', writer=writer, packet=packet, packetIndex=index, turn=0, isFinal=True,
                           program=p['key'], receipt=receipt, history=[], context=t['context'], targets=t['targets'],
                           goals=len(p['goals']))
                key = shards[int(sha(parent.encode())[:8], 16) // 5 % len(shards)] if probe is None else 'whole'
                scenes[key].append(row)
        ledger.append(rec)
    assert len(ledger) == 100*len(parts) and len(headers) == len(parts)
    assert totals['all']['whole'] + sum(errors.values()) == len(ledger)
    assert sum(map(len, scenes.values())) == totals['train']['whole']
    assert sum(v.total() for v in candidates.values()) == totals['all']['options']
    assert sum(v.total() for k, v in candidates.items() if k.startswith('train/whole/')) == totals['train']['wholeOptions']
    shared = labels['train'].keys() & labels['development'].keys()
    lock['internalOverlap'] = dict(distinct=len(shared), train=sum(labels['train'][s] for s in shared),
                                   development=sum(labels['development'][s] for s in shared))
    dest = location or work
    output = {}
    for k, rows in scenes.items():
        path = runs / k / 'scene.jsonl' if probe is None else dest / 'whole.jsonl'
        output[k] = dict(accepted=checked(path, b''.join(map(line, rows)), check),
                         rows=len(rows), families=len({q['parent'] for q in rows}))
    overlap = checked(dest/'overlap.json', document(lock), check)
    history = checked(dest/'ledger.jsonl.gz', gzip.compress(b''.join(map(line, ledger)), mtime=0), check)
    selection = dict(stage=stage, probe=probe, control=control_hash, reader=base['reader'], menu=base['menu'],
                     quantity=dict(menu=menu_digest, overlay=overlay_digest), attempts=len(ledger),
                     plans=plan_manifest, writers=writer_manifest, tools=tools, packets=headers, shards=output,
                     source=digest(here / 'collect.py'), forced=True, policyInference=False, overlap=overlap,
                     ledger=history, counts=totals, byType=by_type, alternatives=candidates, errors=errors,
                     publicHits=len(lock['hits']), publicRows=lock['publicRows'], publicFamilies=len(blocked),
                     internalOverlap=lock['internalOverlap'], excludedParents=sorted(prior | blocked),
                     developmentParents=sorted(k for k in families if fold(k)=='development'),
                     inheritedTrainingRows=sum(lock['priorExposure'].values()))
    token = checked(collection if probe is None else dest / 'collection.json', document(selection), check)
    print('Verified', selection['attempts'], 'train', totals['train'], 'all', totals['all'], token, flush=True)
    return selection
