"""Select the existing repair112 training indices before reading any author text."""
import argparse
from collections import Counter
import gzip
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from rectangle108.collect import (blend, document, digest, fold, line, logs, plan_manifest, read,
                                  root, runs, sha, shard, shards, source)

STUDY = 'consistency114'
CONTROL = logs / 'repair112/schedule.json'
TOKEN = '217927c4f22ba67781259da372d7c3aa8d3da9a558811240bd052d5d6e1afc08'
SPLIT = logs / 'rectangle108/collection.json'
SPLIT_TOKEN = '7dfb841ae940267cc9851835c8fcdd98cfcf170edfff6fa6a702da474fefcd65'
EXCLUSIONS = runs / STUDY / 'exclusions.json'
EXCLUSION_TOKEN = '765084c70ef0c084e18559aae89dc6d657cebcb76ac580774f8447af039b71b1'


def directory(tag):
    if not (tag and tag.isascii() and tag.isalnum()):
        raise ValueError('Use a fresh alphanumeric run name')
    return runs / STUDY / tag


def save(path, body):
    blend.save(path, body)
    return sha(body)


def compressed(rows):
    return gzip.compress(b''.join(map(line, rows)), mtime=0)


def fingerprint(text):
    return sha(blend.normalized(text).encode())


def excluded():
    assert digest(EXCLUSIONS) == EXCLUSION_TOKEN
    data = read(EXCLUSIONS)
    assert data['version'] == 1 and isinstance(data['files'], dict)
    values = data['hashes']
    assert values and values == sorted(set(values))
    assert all(len(x) == 64 and bytes.fromhex(x).hex() == x for x in values)
    return set(values)


def eligible(item, full, body, held, duplicate):
    # A missing pair never removes or reweights the actual schedule row.
    if not item['orderCell'].endswith('1'):
        return 'control-no-assigned-aside'
    if not body:
        return 'control-missing-delimiter'
    if not item['verified']['delivered']:
        return 'control-anchors'
    if full in held or body in held:
        return 'control-overlap'
    if body in duplicate:
        return 'control-repeated-body'
    return 'pair'


def base_records():
    assert digest(CONTROL) == TOKEN and digest(SPLIT) == SPLIT_TOKEN
    control, split = read(CONTROL), read(SPLIT)
    assert control['stage'] == 'repair112' and split['stage'] == 'rectangle108'
    assert control['reader'] == split['reader'] and control['menu'] == split['menu']
    assert split['forced'] and not split['policyInference'] and split['probe'] is None
    assert split['plans'] == digest(source/'manifest.json') == plan_manifest
    assert tuple(split['shards']) == shards
    assert list(control['sources'])[-len(shards):] == ['mass38/'+slug for slug in shards]
    return control, split


def admitted(control, split):
    records, ids, programs = {}, set(), set()
    locked = set(split['developmentParents']) | set(split['excludedParents'])
    for slug in shards:
        key = 'mass38/' + slug
        meta = control['sources'][key]
        path = runs / slug / 'scene.jsonl'
        assert digest(path) == meta['accepted'] == split['shards'][slug]['accepted']
        assert digest(runs/key/'input4.jsonl') == meta['trace']
        assert digest(runs/key/'overlap.json') == meta['overlap']
        assert set(read(runs/key/'overlap.json')['excludeParents']) == locked
        count = 0
        for i, (row, trace) in enumerate(zip(blend.lines(path), blend.lines(runs/key/'input4.jsonl'), strict=True)):
            assert row['split'] == fold(row['parent']) == 'train'
            assert row['parent'] not in locked and shard(row['parent']) == slug
            assert row['kind'] == 'whole' and not row['history'] and row['isFinal']
            assert all(row[k] == trace[k] for k in ('id', 'parent', 'writer', 'context'))
            assert blend.encoded(row['calls']) == trace['labels']
            assert blend.encoded(row['syntax']) == trace['input'] and row['afterDigest'] == trace['after']
            serial = row['packet']*100 + row['packetIndex']
            assert row['situation'] == f'rectangle108-{serial:05d}'
            assert row['id'] == row['situation'] + '-whole-0'
            assert serial not in records and row['id'] not in ids and row['program'] not in programs
            ids.add(row['id'])
            programs.add(row['program'])
            records[serial] = (key, i, row)
            count += 1
        assert count == meta['rows'] == split['shards'][slug]['rows']
    assert len(records) == split['counts']['train']['whole']
    return records


def plans_at(indices):
    path = source/'plans.jsonl.gz'
    assert digest(path) == read(source/'manifest.json')['files'][path.name]
    with gzip.open(path, 'rb') as stream:
        # Mixed archives are indexed by position. Only admitted indices are parsed.
        plans = {i: json.loads(raw) for i, raw in enumerate(stream) if i in indices}
    assert plans.keys() == indices.keys()
    return plans


def candidates(records, plans, packet):
    number = packet['part']
    path = source / f'replay/part-{number}.jsonl.gz'
    assert digest(path) == packet['compressed']
    with gzip.open(path, 'rb') as stream:
        for offset, raw in enumerate(stream):
            serial = 100*number + offset
            if serial not in records:
                continue
            key, index, row = records[serial]
            p, r = plans[serial], json.loads(raw)
            assert p['fold'] == r['fold'] == row['split'] == 'train'
            assert p['family'] == r['parent'] == row['parent']
            assert p['id'] == r['id'] == row['situation']
            assert p['key'] == row['program'] == r['program']
            assert row['receipt'] == packet['sourceHash'] and row['writer'] == packet['writer']
            assert p['kind'] == r['kind'] and p['orderCell'] == r['orderCell']
            assert r['verified']['whole'] and r['whole']['verified']
            assert row['targets'] == r['whole']['targets'] and row['packetIndex'] == offset
            assert all(row[k] == v for k, v in r['whole']['result'].items())
            parts = [s.strip() for s in r['say'].split('|||')]
            assert 1 <= len(parts) <= 2 and all(parts)
            assert ' '.join(parts) == row['say'] and '|||' not in row['say']
            body = parts[1] if len(parts) == 2 else None
            header = dict(source=key, index=index, id=row['id'], parent=row['parent'],
                          serial=serial, packet=number, program=row['program'], writer=row['writer'],
                          operation=p['operation'], orderCell=p['orderCell'], kind=p['kind'],
                          wholeHash=fingerprint(row['say']), bodyHash=fingerprint(body) if body else None,
                          delivered=r['verified']['delivered'], originalRow=blend.encoded(row))
            yield header, p, row, body


def prepare(tag):
    out = directory(tag)
    control, split = base_records()
    held = excluded()
    records = admitted(control, split)
    plans = plans_at(records)
    grouped = [list(candidates(records, plans, packet)) for packet in split['packets']]
    assert len(grouped) == 120 and sum(map(len, grouped)) == len(records)
    entries = [h for group in grouped for h, *_ in group]
    assert len({h['serial'] for h in entries}) == len(records)
    # Keep all original training rows. Do not multiply a text by treating an
    # existing whole or a recurring bare formulation as a fresh teacher view.
    bodies = Counter(h['bodyHash'] for h in entries if h['bodyHash'])
    duplicate = {k for k, n in bodies.items() if n > 1} | {h['wholeHash'] for h in entries}
    stats, cells, packets = Counter(), Counter(), []
    output = []
    for part, group in enumerate(grouped):
        items = []
        for header, plan, row, body in group:
            item = dict(orderCell=header['orderCell'], verified=dict(delivered=header['delivered']))
            use = eligible(item, header['wholeHash'], header['bodyHash'], held, duplicate)
            header['purpose'] = use
            stats[use] += 1
            cells[(header['kind'], header['orderCell'], use)] += 1
            output.append(header)
            if use == 'pair':
                assert body and header['bodyHash'] not in held and header['wholeHash'] not in held
                items.append(dict(meta=header, plan=plan, full=row, body=body))
        path = f'input/part-{part}.jsonl.gz'
        packets.append(dict(part=part, file=path, sha256=save(out/path, compressed(items)), pairs=len(items)))
    assert len({r['bodyHash'] for r in output if r['purpose'] == 'pair'}) == stats['pair'] > 0
    assert sum(h['kind'] == 'remark' for h in output) == control['zones']['rectangle108']['operations']['tool.dialog-reply']
    index = save(out/'index.jsonl.gz', compressed(output))
    info = dict(stage=STUDY, control=TOKEN, collection=SPLIT_TOKEN, exclusions=digest(EXCLUSIONS),
                method=digest(Path(__file__)), reader=control['reader'], menu=control['menu'],
                rows=len(output), counts=stats, cells={'/'.join(k): v for k, v in sorted(cells.items())},
                index=index, packets=packets, trainingOnly=True, policyInference=False)
    token = save(out/'input.json', document(info))
    print(tag, token, dict(stats), info['cells'], flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('tag')
    prepare(parser.parse_args().tag)
