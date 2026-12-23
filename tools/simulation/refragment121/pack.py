"""Convert signed live-group traces through the unchanged input4 tensor packer."""
from collections import Counter
from hashlib import file_digest
import gzip
import json
from pathlib import Path
import subprocess
import sys

import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[2]
logs = root / 'tests/lineage/simulation'
stage = 'refragment121'
control = 'e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536'


def digest(path):
    with path.open('rb') as f:
        return file_digest(f, 'sha256').hexdigest()


def read(path, expected=None):
    if expected is not None:
        assert digest(path) == expected, path
    return json.loads(path.read_bytes())


def write(path, obj):
    with path.open('x') as out:
        json.dump(obj, out, indent=2, allow_nan=False)
        out.write('\n')


def evidence(lane, source):
    report = read(lane / 'report.json')
    assert report['study'] == stage
    for k, base in [('scripts', root), ('records', root), ('sources', source)]:
        for f, sha in report['provenance'][k].items():
            assert digest(base / f) == sha, f
    for f, sha in report['outputs'].items():
        assert digest(lane / f) == sha
    return report


def key(fold):
    return 'mass38/' + stage + '-pieces-' + str(fold)


def source_rows(control, fold, lane):
    k = f'mass38/paths100-{lane}-{fold}'
    e = control['sources'][k]
    path = root / 'runs' / Path(k).name / 'scene.jsonl'
    assert digest(path) == e['accepted']
    return [json.loads(line) for line in path.read_bytes().splitlines()]


def plan(folder, fold, frozen):
    lane = folder / ('lane-' + str(fold))
    r = evidence(lane, frozen)
    assert r['fold'] == fold
    source = read(logs / 'paths100/schedule.json', control)
    proof = read(logs / 'paths100/packs.json', source['contrast']['selection'])
    excluded = set(proof['excludedParents']) | set(proof['developmentParents'])
    original = source_rows(source, fold, 'pieces')
    whole = source_rows(source, fold, 'whole')
    whole_scales = np.ones(len(whole), dtype='<f4')
    parts, metadata, targets, weights, situations = [], [], [], [], []
    old, accepted, reasons, kinds = Counter(), Counter(), Counter(), Counter()
    edits = lambda seq: [c for x in seq for c in x['calls'] if c['type'] != 'tool.draw-find']
    with gzip.open(lane / 'evidence.jsonl.gz', 'rt') as stream:
        for record in map(json.loads, stream):
            kind, offsets, m = record['status'], record['original'], record['mass']
            assert kind in ('existingWhole', 'merged', 'aligned', 'retained')
            kinds[kind] += 1
            if 'reason' in record:
                assert kind == 'retained'
                reasons[record['reason']] += 1
            assert offsets == list(range(len(parts), len(parts)+len(offsets)))
            parts.extend(offsets)
            reference = [original[i] for i in offsets]
            assert len(reference) == len(record['reference']) == record['goals']
            assert record['parent'] not in excluded
            for row, test in zip(reference, record['reference'], strict=True):
                assert row['situation'] == record['id'] and row['parent'] == record['parent']
                assert row['split'] == 'train' and row['id'] == test['id']
                assert row['afterDigest'] == test['after'] and row['exchange'] == test['exchange']
                assert test['decisions'] == len(row['targets'])
            extra = 0
            if 'whole' in record:
                flat = whole[record['whole']]
                assert flat['situation'] == record['id'] and flat['parent'] == record['parent']
                assert flat['afterDigest'] == reference[-1]['afterDigest']
                extra = len(flat['targets'])
            before = sum(len(x['targets']) for x in reference)
            active = record['active']
            after = sum(x['decisions'] for x in active)
            assert (before, extra, after) == (m['old'], m['extra'], m['next'])
            old[kind] += len(offsets)
            accepted[kind] += len(active)
            if kind == 'existingWhole':
                assert extra and not after and not active and record['grouping']['parts'] == 1
                assert record['existingWhole']['after'] == reference[-1]['afterDigest']
                assert record['existingWhole']['focus'] == record['reference'][-1]['focus']
                assert m['assignedTo'] == 'whole'
                whole_scales[record['whole']] = (before + extra) / extra
                matched = extra * float(whole_scales[record['whole']])
            else:
                assert after and m['assignedTo'] == 'pieces'
                if kind == 'retained':
                    assert active == record['reference']
                    selected = reference
                else:
                    attempts = record['attempts']
                    assert len(attempts) == len(active) == record['grouping']['parts']
                    assert [i for t in attempts for i in t['indices']] == list(range(len(reference)))
                    selected = [t['result'] for t in attempts]
                    assert edits(selected) == edits(reference)
                    assert (kind == 'merged') == (len(active) < len(reference))
                    for trial, chosen in zip(attempts, selected, strict=True):
                        last = trial['indices'][-1]
                        assert chosen['trace']['after'] == reference[last]['afterDigest']
                        assert chosen['focus'] == record['reference'][last]['focus']
                        assert chosen['lookups'] == trial['lookups']
                        assert chosen['created'] == trial['created']
                        assert chosen['calls'] == trial['calls']
                        assert all(not x.get('issue') and not x.get('resolution') for x in chosen['receipts'])
                factor = before / after
                assert m['weight'] == factor
                weights.extend([factor] * len(selected))
                matched = extra + after * float(np.float32(factor))
                for i, (item, rec) in enumerate(zip(selected, active, strict=True)):
                    if i:
                        assert rec['before'] == active[i-1]['after']
                    assert rec['context']['condition'] == 'input4'
                    assert rec['context']['turns'] == ['user', 'assistant'] * i
                    assert rec['context']['history'] == sum(x['requestWires']+x['replyWires'] for x in active[:i])
                    assert len(item['targets']) == len(item['calls'])+1 == rec['decisions']
                    metadata.append(dict(situation=record['id'], parent=record['parent'], writer=record['writer'],
                                         id=rec['id'], kind=kind, turn=i, context=rec['context'],
                                         query=rec['query'], labels=rec['labels'], after=rec['after']))
                    targets.append(item['targets'])
            assert before + extra == m['before']
            assert abs(matched - m['before']) <= np.finfo(np.float32).eps * m['before']
            situations.append(dict(id=record['id'], parent=record['parent'], kind=kind,
                                   original=before, whole=extra, active=after, weight=m['weight'],
                                   before=m['before'], float32Mass=matched, reason=record.get('reason')))
    assert len(parts) == len(original) == r['counts']['originalSteps']
    assert len(metadata) == r['counts']['activeSteps'] == len(weights)
    assert len(set(x['id'] for x in metadata)) == len(metadata)
    assert len(set(x['id'] for x in situations)) == len(situations)
    assert kinds == r['status'] and reasons == r['reasons']
    with gzip.open(lane / 'encoded.jsonl.gz', 'rt') as stream:
        for row, encoded in zip(metadata, map(json.loads, stream), strict=True):
            trace = encoded['trace']
            assert all(trace[k] == row[k] for k in ['id','parent','writer','context','query','labels','after'])
            assert trace['turns'] == row['turn'] and not trace['excluded'] and not trace['candidates']
            row['trace'] = trace
    return dict(report=r, metadata=metadata, targets=targets, wholeScales=whole_scales,
                piecesScales=np.array(weights, dtype='<f4'), old=old, new=accepted, situations=situations)


def verify(arrays, menu, rows, targets):
    assert not arrays['dev'].any() and 'mask' not in arrays
    assert len(arrays['lens']) == len(rows) == len(targets)
    assert len(arrays['gold']) == sum(len(v) for v in targets)
    inventory = read(logs / 'coverage/classes.json')
    assert inventory['dataset'] == menu['dataset']
    constants = [inventory['classes'].index(o['type']) if o['type'] in inventory['classes'] else 0
                 for o in inventory['catalog']]
    assert len(constants) == menu['constants']
    labels = Counter()
    offset = step = 0
    for i, (n, row, group) in enumerate(zip(arrays['lens'], rows, targets, strict=True)):
        ids = arrays['wire'][offset:offset+n]
        types = arrays['types'][ids]
        assert n <= menu['positions'] and arrays['memory'][i] == row['context']['world']
        assert row['trace']['step'] == group[-2][0] and group[-1][1] == 0
        assert row['trace']['operation'] == group[-2][1]
        for j, target in enumerate(group):
            assert arrays['gold'][step].tolist() == [i, *target]
            end, code, *args = target
            assert (code == 0) == (j == len(group)-1)
            assert 0 <= end < n
            labels[menu['ops'][code] or 'STOP'] += 1
            slots = menu['slots'][code]
            assert all(x == -1 for x in args[len(slots):])
            for k, pointer in enumerate(args[:len(slots)]):
                assert 0 <= pointer < len(constants)+end
                kind = constants[pointer] if pointer < len(constants) else types[pointer-len(constants)]
                assert menu['domain'][code][k][kind]
            step += 1
        offset += n
    assert offset == len(arrays['wire']) and step == len(arrays['gold'])
    return labels


def pack(frozen, folder, i):
    sys.path.insert(0, str(frozen / 'tools/simulation'))
    import fit
    assert fit.ROOT == frozen
    prepared = plan(folder, i, frozen)
    rows, targets = prepared['metadata'], prepared['targets']
    output = root / 'runs' / key(i)
    lane = folder / ('lane-'+str(i))
    assert not output.exists()
    header = read(lane / 'header.json')
    menu, memory = header['config'], []
    with subprocess.Popen(['node', here / 'bridge.mjs', frozen, lane],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as child:
        assert fit.read(child) == header
        arrays = fit.pack(child, header, [dict(id=x['id'], trace=x['trace']) for x in rows],
                          memory=memory, retain_atoms=True)
        child.stdin.close()
        assert child.wait() == 0
    arrays['memory'] = np.asarray(memory, dtype=np.int64)
    ops = verify(arrays, menu, rows, targets)
    report = prepared['report']
    assert ops.total() == report['counts']['activeDecisions']
    output.mkdir()
    write(output / 'overlap.json', dict(stage=stage, fold=i, reader=report['reader'],
        provenance=digest(lane / 'report.json'), assigned=report['input'], rows=len(rows),
        accepted=report['outputs']['evidence.jsonl.gz']))
    with (output / 'input4.jsonl').open('x') as stream:
        for row in rows:
            stream.write(json.dumps(row['trace'], separators=(',', ':'))+'\n')
    with (output / 'input4.npz').open('xb') as stream:
        np.savez_compressed(stream, **arrays)
    scripts = {p.name:digest(p) for p in [here/'bridge.mjs',here/'pack.py']}
    helpers = {k:digest(frozen/k) for k in ['tools/simulation/fit.py','tools/context/fit.py',
                                           'models/common/training/batches.py']}
    metadata = dict(menu=menu, input='input4', accepted=report['outputs']['evidence.jsonl.gz'],
        overlap=digest(output/'overlap.json'), trace=digest(output/'input4.jsonl'),
        encoder=report['provenance']['scripts']['tools/simulation/refragment121/transaction.mjs'],
        rows=len(rows), parents=len({x['parent'] for x in rows}),
        withHistory=sum(bool(x['turn']) for x in rows), writer=Counter(x['writer'] for x in rows),
        excluded={}, rowsWithContrasts=0, arguments=0, fixedCompetitor=0, competitors=0, decisions=ops.total())
    write(output/'input4.json', metadata)
    files={k:digest(output/k) for k in ['input4.npz','input4.json','input4.jsonl','overlap.json']}
    write(output/'proof.json',dict(fold=i, source=digest(lane/'report.json'), outputs=files,
        old=prepared['old'], new=prepared['new'], operations=ops, scripts=scripts, helpers=helpers))
    print(i, len(rows), ops, 'withHistory', metadata['withHistory'])


if __name__ == '__main__':
    assert len(sys.argv) == 4 and sys.argv[3] in map(str,range(5)), 'pack.py FROZEN_ROOT RUN FOLD'
    pack(Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(), int(sys.argv[3]))
