"""Augment only archived pairs96 inputs with SOP-bound new-end pointers.

No ordered SOP means no alias. No labels are added or removed. New path
programs are executed and packed separately in the native relation menu.
"""
import argparse
from collections import Counter
from contextlib import contextmanager
from io import BytesIO
import json
from pathlib import Path
from subprocess import PIPE, Popen
import sys

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from quantity100.training import (compact, digest, hashes, identifier, parent_hash,
                                  prior, read, root, runs, sha, traces)
from quantity100.overlay import check_parent, count_ops, encoded, inspect_arrays, save, signature
from relation107.patch import align, materialize, role

contract = '8c89bc2465f587168b7bfc7923eaf941ac365483740ae36c744d59f2fbfae208'
menu_digest = 'c74f2ba783eda4123c279f1a2c19b0cbbf54afd8cb36dc4ad060b56d17d1e167'
smoke = ['mass38/order74-refresh-lookup41-plans45-opus-0', 'mass38/contrasts96-0',
         'mass38/interleave88-0', 'trunk59/s1/bound54-mass38-drawPlans38']


def implementation():
    paths = [here/k for k in ('symbols.mjs', 'source.mjs', 'menu.mjs', 'relation.mjs',
                              'patch.py', 'overlay.py')]
    paths += [here.parent/'quantity100'/k for k in ('overlay.py', 'training.py', 'patch.py')]
    paths += [root/k for k in ('models/common/encoder.mjs', 'models/common/space.mjs',
                              'models/common/training/translate.mjs', 'wireVMTools/common/wires.mjs',
                              'wireVMTools/common/source-order.mjs', 'wireVMTools/diagram/parameters/scope.mjs',
                              'wireVMTools/common/parser.mjs', 'wireVMTools/common/sop-world-instance.mjs',
                              'models/common/assets/runtime.zip')]
    return {str(p.relative_to(root)): digest(p) for p in paths}


@contextmanager
def codec():
    with Popen(['node', here/'symbols.mjs'], stdin=PIPE, stdout=PIPE) as process:
        def send(items):
            process.stdin.write(encoded(items))
            process.stdin.flush()
            return json.loads(process.stdout.readline())
        try:
            raw = process.stdout.readline()
            header = json.loads(raw)
            assert sha(raw) == sha(encoded(header)) == menu_digest
            assert header['role'] == role and header['menu']['dataset'] == contract
            assert sha(compact(header['checks']).encode()) == contract
            yield header, send
        finally:
            process.stdin.close()
            process.stdout.close()
            assert process.wait() == 0


def readings(key, entry, sources):
    """Follow the original training selection and authenticate row order."""
    if 'accepted' not in entry:
        return None
    path = runs/key
    raw = read(path/'input4.json')
    lock = read(path/'overlap.json')
    assert digest(path/'overlap.json') == raw['overlap']
    excluded = set(lock['excludeParents'])
    records = runs/raw.get('selection', {}).get('scene', Path(key).name+'/scene.jsonl')
    token = digest(records)
    assert token == entry['accepted'] == raw['accepted'] == lock['accepted']
    sources[str(records.relative_to(root.parent))] = token
    rows = traces(key, entry)
    output = []
    with records.open() as stream:
        for row in map(json.loads, stream):
            if row['parent'] in excluded:
                continue
            t = rows[len(output)]
            assert row['split'] == 'train'
            assert all(row[k] == t[k] for k in ('id', 'parent', 'writer'))
            assert identifier(t) in hashes(row['syntax'])
            if row.get('sourceOrder'):
                output.append([row['syntax'], row['sourceOrder']])
            else:
                output.append([None, None])
    assert len(output) == entry['rows']
    return output


def prepare(key, entry, header, send, sources, folder, index):
    parent = check_parent(key, entry, header)
    rows = readings(key, entry, sources)
    a = inspect_arrays(key)
    if rows is None:
        ordered = values = 0
        lengths, names = np.zeros(parent['rows'], 'i4'), np.empty(0, 'i4')
    else:
        projected = []
        for i in range(0, len(rows), 128):
            projected.extend(send(rows[i:i+128]))
        ordered = sum(v is not None for v in projected)
        lengths, names, values = align(a, projected, header['menu'], key)
    assert len(a['lens']) == parent['rows'] and not a['dev'].any()
    changed = np.flatnonzero(lengths)
    ops = count_ops(header['menu'], a, [{'row': i} for i in changed])
    data = BytesIO()
    np.savez_compressed(data, lengths=lengths, names=names)
    filename = f'pack-{index:03}.npz'
    encoded = data.getvalue()
    path = folder/filename
    if path.exists():
        assert digest(path) == sha(encoded)
    else:
        save(path, encoded)
    return dict(**parent, file=filename, evidence=sha(encoded), gold=signature(a['gold']),
                decisions=len(a['gold']), changedRows=len(changed), ordered=ordered,
                values=values, inserts=len(names), ops=ops)


def build(folder, selected=None):
    base = prior()
    full = selected is None
    entries = {k: v for k, v in base['sources'].items() if full or k in selected}
    assert entries and (full or set(entries) == set(selected))
    folder.mkdir(parents=True, exist_ok=True)
    assert not (folder/'overlay.json').exists()
    code = implementation()
    sources, packs, totals = {}, {}, Counter()
    operations = {k: Counter() for k in ('all', 'withOption', 'maskedWithOption')}
    with codec() as (header, send):
        for index, (key, entry) in enumerate(entries.items()):
            details = prepare(key, entry, header, send, sources, folder, index)
            packs[key] = details
            totals.update({k: details[k] for k in ('rows', 'ordered', 'changedRows', 'values', 'inserts', 'decisions')})
            for g, counts in details['ops'].items():
                operations[g].update(counts)
            print(key, details['rows'], details['changedRows'], details['inserts'], flush=True)
    if full:
        assert totals['rows'] == base['rows'] and operations['all'] == Counter(base['operations'])
    assert code == implementation()
    summary = dict(complete=full, parent=parent_hash, contract=contract, implementation=code, inputReadings=sources,
                   totals=dict(totals), operations=operations, menu=save(folder/'menu.json', encoded(header)), packs=packs)
    print('overlay', save(folder/'overlay.json', encoded(summary)), dict(totals), flush=True)


class Overlay:
    def __init__(self, folder, expected=None, *, smoke_only=False):
        self.folder = Path(folder)
        self.hash = digest(self.folder/'overlay.json')
        if expected:
            assert expected == self.hash
        self.summary = read(self.folder/'overlay.json')
        s = self.summary
        assert s['parent'] == parent_hash and s['contract'] == contract
        assert s['implementation'] == implementation()
        assert s['complete'] or smoke_only
        self.parent = prior()
        if s['complete']:
            assert list(self.parent['sources']) == list(s['packs'])
            assert Counter(s['operations']['all']) == Counter(self.parent['operations'])
        assert digest(self.folder/'menu.json') == s['menu'] == menu_digest
        self.header = read(self.folder/'menu.json')
        self.menu = self.header['menu']
        assert self.menu['dataset'] == contract and self.header['role'] == role

    def arrays(self, key, *, verify=False, vectors=True):
        proof = self.summary['packs'][key]
        checked = check_parent(key, self.parent['sources'][key], self.header)
        assert all(proof[k] == value for k, value in checked.items())
        a = inspect_arrays(key, vectors=vectors)
        assert signature(a['gold']) == proof['gold'] and not a['dev'].any()
        if not verify:
            a.pop('atoms')
        body = (self.folder/proof['file']).read_bytes()
        assert sha(body) == proof['evidence']
        with np.load(BytesIO(body), allow_pickle=False) as archive:
            lengths, names = archive['lengths'], archive['names']
        assert len(names) == proof['inserts'] and np.count_nonzero(lengths) == proof['changedRows']
        return materialize(a, lengths, names, self.header, verify)


def check(folder, vectors=False):
    loader = Overlay(folder, smoke_only=True)
    for key, value in loader.summary['inputReadings'].items():
        assert digest(root.parent/key) == value
    counts = Counter()
    for key, doc in loader.summary['packs'].items():
        a = loader.arrays(key, verify=True, vectors=vectors)
        counts.update(rows=len(a['lens']), decisions=len(a['gold']), inserts=doc['inserts'])
        print('Verified', key, doc['changedRows'], flush=True)
    assert all(loader.summary['totals'][k] == v for k, v in counts.items())
    print(compact(dict(sha256=loader.hash, counts=dict(counts), vectors=vectors)))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('command', choices=('smoke', 'build', 'check'))
    cli.add_argument('folder', type=Path)
    cli.add_argument('--pack', action='append')
    cli.add_argument('--vectors', action='store_true')
    args = cli.parse_args()
    assert not args.pack or args.command == 'smoke'
    if args.command != 'check':
        build(args.folder, (args.pack or smoke) if args.command == 'smoke' else None)
    if args.command != 'build':
        check(args.folder, vectors=args.vectors or args.command == 'smoke')
