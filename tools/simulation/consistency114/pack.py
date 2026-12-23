"""Build independent bare input4 packs, preserving the existing repair112 schedule."""
import argparse
from collections import Counter
import gzip
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from consistency114.prepare import (EXCLUSION_TOKEN, HERE, SPLIT_TOKEN, STUDY, TOKEN, base_records, blend,
                                   compressed, digest, directory, document, excluded, fingerprint, line,
                                   read, root, runs, save, sha, shard, shards)
from consistency114.transport import Domain, transport
from clauses99.pack import verify_row
from paths100.pack import encode, pins


def implementation():
    code = [Path(__file__), HERE/'transport.py', HERE/'prepare.py', HERE/'alignment.mjs', HERE/'replay.mjs']
    return {**pins(), **{p.relative_to(root).as_posix(): digest(p) for p in code}}


def records(path, token):
    assert digest(path) == token, path
    with gzip.open(path, 'rb') as stream:
        yield from map(json.loads, stream)


def select(home, group):
    control, split = base_records()
    script = implementation()
    reference = read(home/'input.json')
    assert reference['trainingOnly'] and not reference['policyInference']
    assert reference['control'] == TOKEN and reference['collection'] == SPLIT_TOKEN
    assert reference['method'] == digest(HERE/'prepare.py')
    assert reference['exclusions'] == EXCLUSION_TOKEN
    held = excluded()
    eligible, selected, ledger = {}, [], []
    slug = shards[group]
    key = 'mass38/' + slug
    original = control['sources'][key]
    for entry in records(home/'index.jsonl.gz', reference['index']):
        if entry['source'] == key:
            assert shard(entry['parent']) == slug
            assert entry['parent'] not in split['developmentParents'] + split['excludedParents']
            assert entry['index'] == len(ledger)
            ledger.append(entry)
            if entry['purpose'] == 'pair':
                assert entry['bodyHash'] not in held and entry['wholeHash'] not in held
                assert entry['serial'] not in eligible
                eligible[entry['serial']] = entry.copy()
    assert len(ledger) == original['rows']
    token = digest(home/'input.json')
    receipts, methods = [], None
    menu = read(runs/key/'input4.json')['menu']
    for i, packet in enumerate(reference['packets']):
        path = home / 'replay' / f'part-{i}.json'
        report = read(path)
        assert report['part'] == packet['part'] == i
        assert report['source'] == packet['sha256'] and report['input'] == token
        assert report['reader'] == control['reader'] and report['menu'] == menu['dataset']
        assert report['forced'] and not report['policyInference'] and report['trainingOnly']
        if methods is None:
            methods = report['methods']
            assert all(digest(root/k) == v for k, v in methods.items())
        assert methods == report['methods']
        raw = path.with_suffix('.jsonl.gz').read_bytes()
        assert sha(raw) == report['compressed']
        plain = gzip.decompress(raw)
        assert sha(plain) == report['raw']
        stats = Counter()
        for item in map(json.loads, plain.splitlines()):
            stats[item['status']] += 1
            header = item['meta']
            if header['source'] != key:
                continue
            assert eligible.pop(header['serial']) == header
            assert header['packet'] == i
            original_row = ledger[header['index']]
            original_row['outcome'] = item['status']
            if item['status'] == 'paired':
                row = item['bare']
                assert row['split'] == 'train' and row['id'] == header['id']+'-bare'
                assert row['parent'] == header['parent'] and row['program'] == header['program']
                assert fingerprint(row['say']) == header['bodyHash']
                assert row['history'] == [] and row['context']['history'] == 0
                original_row['bareIndex'] = len(selected)
                selected.append(item)
        assert dict(stats) == report['counts'] and stats.total() == report['rows'] == packet['pairs']
        receipts.append(digest(path))
    assert not eligible and len(receipts) == 120
    assert selected and [x['meta']['index'] for x in selected] == sorted(x['meta']['index'] for x in selected)
    origin = runs / slug / 'scene.jsonl'
    assert digest(origin) == original['accepted']
    for row, entry in zip(blend.lines(origin), ledger, strict=True):
        assert row['id'] == entry['id'] and entry['originalRow'] == blend.encoded(row)
        if 'bareIndex' in entry:
            paired = selected[entry['bareIndex']]['bare']
            assert all(row[k] == paired[k] for k in ('writer','parent','program','scene','focus','calls',
                                                     'reply','replySyntax','afterDigest','context'))
            assert row['say'].endswith(' '+paired['say']) and row['say'] != paired['say']
    assert digest(runs/key/'input4.npz') == original['packed']
    assert digest(runs/key/'input4.jsonl') == original['trace']
    assert digest(runs/key/'input4.json') == original['metadata']
    assert digest(runs/key/'overlap.json') == original['overlap']
    binding = dict(stage=STUDY, control=TOKEN, input=token, exclusions=EXCLUSION_TOKEN, receipts=receipts,
                   methods=methods, packing=script, source=key, original=original, forced=True,
                   trainingOnly=True, policyInference=False)
    return menu, selected, ledger, binding


def lock_for(binding, rows, scene):
    return dict(accepted=sha(scene), rows=rows, alreadyFiltered=True, trainingOnly=True,
                excludeParents=read(runs/binding['source']/'overlap.json')['excludeParents'],
                input=binding['input'], control=TOKEN, exclusions=EXCLUSION_TOKEN,
                committedHistory=digest(HERE.parent/'paths100/recorded.mjs'))


def inspect(folder, menu, selected, ledger, binding):
    meta, steps, starts = blend.packed(folder, menu)
    assert meta['encoder'] == digest(HERE.parent/'fit31/encode.mjs')
    assert meta['rows'] == len(selected) and not meta['withHistory']
    assert meta['accepted'] == digest(folder/'scene.jsonl')
    source = runs / binding['source']
    _, prior, before = blend.packed(source, menu)
    bare = Domain(folder, menu, steps, starts)
    full = Domain(source, menu, prior, before)
    for i, (example, trace) in enumerate(zip(selected, blend.lines(folder/'input4.jsonl'), strict=True)):
        row = example['bare']
        verify_row(row, trace, bare.block(i), menu, [])
        assert bare.memory[i] == trace['context']['world']
    negatives = [x['kind'] == 'remark' for x in ledger]
    arrays, stats = transport(full, bare, selected, len(ledger), negatives)
    return arrays, dict(stats)


def summarize(ledger):
    return dict(Counter('/'.join((r['kind'], r['orderCell'], r.get('outcome', r['purpose']))) for r in ledger))


def group(home, n):
    menu, selected, ledger, binding = select(home, n)
    destination = home/'packs'/shards[n]
    scene = b''.join(line(x['bare']) for x in selected)
    lock = lock_for(binding, len(selected), scene)
    destination.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=destination.parent, prefix='building-') as temp:
        folder = destination if destination.exists() else Path(temp)/'batch'
        if not destination.exists():
            source = Path(temp)/'scene.jsonl'
            save(source, scene)
            encode(source, folder, lock)
            source.rename(folder/'scene.jsonl')
        assert digest(folder/'scene.jsonl') == lock['accepted'] and read(folder/'overlap.json') == lock
        arrays, stats = inspect(folder, menu, selected, ledger, binding)
        addresses = folder/'transport.npz'
        if not destination.exists():
            with addresses.open('xb') as f:
                np.savez_compressed(f, **arrays)
            save(folder/'index.jsonl.gz', compressed(ledger))
        with np.load(addresses, allow_pickle=False) as stored:
            assert set(stored.files) == set(arrays) and all(np.array_equal(stored[k], v) for k, v in arrays.items())
        assert list(records(folder/'index.jsonl.gz', digest(folder/'index.jsonl.gz'))) == ledger
        files = {k:digest(folder/k) for k in ('input4.json','input4.jsonl','input4.npz','overlap.json',
                                             'scene.jsonl','transport.npz','index.jsonl.gz')}
        report = dict(binding, files=files, counts=stats, cells=summarize(ledger))
        assert binding['packing'] == implementation()
        if destination.exists():
            assert read(folder/'proof.json') == report
        else:
            save(folder/'proof.json', document(report))
            folder.rename(destination)
    print(shards[n], stats, flush=True)


def collect(home):
    control, split = base_records()
    info = read(home/'input.json')
    files, rows, sources = {}, [], {}
    tally, cells = Counter(), Counter()
    signatures = None
    for slug in shards:
        path = home/'packs'/slug
        proof = read(path/'proof.json')
        key = 'mass38/'+slug
        assert proof['control'] == TOKEN and proof['source'] == key
        assert proof['packing'] == implementation() and proof['original'] == control['sources'][key]
        assert proof['trainingOnly'] and not proof['policyInference'] and proof['forced']
        assert proof['exclusions'] == EXCLUSION_TOKEN and proof['input'] == digest(home/'input.json')
        assert all(digest(path/k) == v for k,v in proof['files'].items())
        if signatures is None:
            signatures = proof['receipts']
        assert signatures == proof['receipts']
        tally.update(proof['counts'])
        cells.update(proof['cells'])
        rows.extend(records(path/'index.jsonl.gz', proof['files']['index.jsonl.gz']))
        sources[key] = dict(proof=digest(path/'proof.json'), counts=proof['counts'])
    assert signatures == [digest(home/'replay'/f'part-{i}.json') for i in range(120)]
    assert len(rows) == len({r['id'] for r in rows}) == tally['original'] == info['rows']
    assert len({r['program'] for r in rows}) == len(rows) == split['counts']['train']['whole']
    assert tally['negativeOriginal'] == control['zones']['rectangle108']['operations']['tool.dialog-reply']
    assert tally['positive'] + tally['negative'] == tally['paired']
    assert len({r['bodyHash'] for r in rows if 'bareIndex' in r}) == tally['paired']
    assert sum(r['purpose'] == 'pair' for r in rows) == info['counts']['pair']
    files['index-output.jsonl.gz'] = save(home/'index-output.jsonl.gz', compressed(sorted(rows,key=lambda r:r['serial'])))
    result = dict(stage=STUDY, control=TOKEN, input=digest(home/'input.json'), exclusions=EXCLUSION_TOKEN,
                  reader=control['reader'], menu=control['menu'], trainingOnly=True, policyInference=False,
                  originalRows=control['rows'], counts=tally, cells=cells, sources=sources, files=files)
    checksum = save(home/'packs.json', document(result))
    print(home, checksum, dict(tally), cells, flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('tag')
    choice = cli.add_mutually_exclusive_group()
    choice.add_argument('--group', type=int, choices=range(len(shards)))
    choice.add_argument('--collect', action='store_true')
    args = cli.parse_args()
    work = directory(args.tag)
    if not args.collect:
        for index in range(len(shards)) if args.group is None else (args.group,):
            group(work,index)
    if args.group is None:
        collect(work)
