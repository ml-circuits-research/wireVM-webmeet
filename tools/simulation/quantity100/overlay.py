"""Build or verify a compact, training-only input4 overlay on pairs96.

No reader, model, or historical pack is run or rewritten. The JS subprocess
only decodes archived SOP, projects cardinal wires, and encodes their symbols.
"""
from argparse import ArgumentParser
from collections import Counter
from contextlib import contextmanager
from hashlib import sha256
import gzip
import json
from pathlib import Path
from subprocess import Popen, PIPE

import numpy as np

if __package__:
    from .training import compact, digest, here, lineage, original, parent_hash, prior, read, recover, root, runs, sha
    from .patch import align, boundaries, materialize, refs, role
else:
    from training import compact, digest, here, lineage, original, parent_hash, prior, read, recover, root, runs, sha
    from patch import align, boundaries, materialize, refs, role

contract = '26707512e777d29415b768ac7e6692295582ace18ecaa3a7a90e7681cc0f79ac'
smoke = 'trunk59/s1/bound54-mass38-drawPlans38'


def implementation():
    paths = [here/file for file in ('cardinals.mjs', 'create.mjs', 'sources.mjs', 'symbols.mjs',
                                     'overlay.py', 'training.py', 'patch.py')]
    paths += [root/p for p in ('models/common/encoder.mjs', 'models/common/space.mjs',
                              'models/common/training/translate.mjs', 'wireVMTools/common/wires.mjs',
                              'wireVMTools/common/parser.mjs', 'wireVMTools/common/sop-world-instance.mjs')]
    return {str(p.relative_to(root)): digest(p) for p in paths}


def save(path, body):
    with path.open('xb') as f:
        f.write(body)
    return sha(body)


def encoded(value):
    return (compact(value)+'\n').encode()


def signature(array):
    return sha256(np.ascontiguousarray(array).view('u1')).hexdigest()


@contextmanager
def codec():
    with Popen(['node', here/'symbols.mjs'], stdin=PIPE, stdout=PIPE) as job:
        def send(body):
            job.stdin.write(encoded(body))
            job.stdin.flush()
            return json.loads(job.stdout.readline())
        try:
            head = json.loads(job.stdout.readline())
            assert head['role'] == role and head['menu']['dataset'] == contract
            assert sha(compact(head['checks']).encode()) == contract
            yield head, send
        finally:
            job.stdin.close()
            job.stdout.close()
            assert job.wait() == 0


def inspect_arrays(key, vectors=False):
    path = runs/key/'input4.npz'
    with np.load(path, allow_pickle=False) as z:
        return {k: z[k] for k in z.files if vectors or k != 'vectors'}


def weight_path(key, entry):
    return lineage/entry['weightFile'] if 'weightFile' in entry else lineage/'lookup41/balanced45'/(Path(key).name+'.f32')


def check_parent(key, entry, header):
    path = runs/key
    control = read(path/'input4.json')
    assert control['trace'] == entry['trace'] == digest(path/'input4.jsonl')
    assert control['menu'] == header['baseline'] and control['rows'] == entry['rows']
    packed = digest(path/'input4.npz')
    if entry.get('packed'):
        assert packed == entry['packed'], key
    if 'weights' in entry:
        file = weight_path(key, entry)
        assert digest(file) == entry['weights'] and file.stat().st_size == 4*entry['rows']
    return dict(header=digest(path/'input4.json'), trace=entry['trace'], packed=packed,
                rows=entry['rows'], weights=entry.get('weights'))


def count_ops(menu, a, records):
    choices = np.zeros(len(a['lens']), dtype=bool)
    choices[[r['row'] for r in records]] = True
    live = choices[a['gold'][:, 0]]
    mask = a['mask'] > 0 if 'mask' in a else np.ones(len(live), dtype=bool)
    return {k: dict(zip((x or 'STOP' for x in menu['ops']),
                        np.bincount(a['gold'][where, 2], minlength=len(menu['ops'])).tolist()))
            for k, where in [('all', mask), ('withOption', mask & live), ('maskedWithOption', ~mask & live)]}


def prepare_pack(key, entry, header, send, lookup, sources, folder, serial):
    checks = check_parent(key, entry, header)
    traces, sentences = recover(key, entry, lookup, sources)
    projections = []
    for i in range(0, len(sentences), 512):
        projections.extend(send(sentences[i:i+512]))
    a = inspect_arrays(key)
    rows, kinds, uses = align(a, projections, header['menu'], traces)
    evidence = b''.join(encoded(r) for r in rows)
    file = f'pack-{serial:03}.jsonl.gz'
    receipt = save(folder/file, gzip.compress(evidence, mtime=0))
    ops = count_ops(header['menu'], a, rows)
    return dict(**checks, file=file, evidence=receipt, raw=sha(evidence),
                gold=signature(a['gold']), decisions=len(a['gold']), changedRows=len(rows),
                inserts=kinds.total(), sources=dict(kinds), uses=dict(uses), ops=ops)


def build(folder, selected=None):
    source = prior()
    full = selected is None
    entries = {k: v for k, v in source['sources'].items() if full or k in selected}
    assert entries and (full or set(entries) == set(selected))
    folder.mkdir(parents=True, exist_ok=False)
    code = implementation()
    lookup, sources = original(entries)
    packs = {}
    totals, kinds, uses = Counter(), Counter(), Counter()
    operations = {k: Counter() for k in ('all', 'withOption', 'maskedWithOption')}
    with codec() as (header, send):
        for index, (key, entry) in enumerate(entries.items()):
            pack = prepare_pack(key, entry, header, send, lookup, sources, folder, index)
            packs[key] = pack
            totals.update({k: pack[k] for k in ('rows', 'changedRows', 'inserts', 'decisions')})
            kinds.update(pack['sources'])
            uses.update(pack['uses'])
            for group, values in pack['ops'].items():
                operations[group].update(values)
            print(key, pack['rows'], pack['changedRows'], pack['inserts'], flush=True)
        symbols = send(None)
    assert implementation() == code
    if full:
        assert totals['rows'] == source['rows'] and operations['all'] == Counter(source['operations'])
    assert totals['inserts'] == kinds.total()
    summary = dict(complete=full, parent=parent_hash, contract=contract, implementation=code,
                   inputReadings=sources, totals=dict(totals), sources=dict(kinds), controls=dict(uses),
                   operations=operations, menu=save(folder/'menu.json', encoded(header)),
                   symbols=save(folder/'symbols.json', encoded(symbols)), packs=packs)
    print('overlay', save(folder/'overlay.json', encoded(summary)), dict(totals), dict(kinds), flush=True)
    return summary


def verify_arrays(old, changed, rows, menu):
    """Undo every index shift and verify the unchanged linked action stream."""
    ids, steps = boundaries(old)
    after, now = boundaries(changed)
    assert np.array_equal(steps, now)
    lengths = np.zeros(len(ids), dtype=np.int32)
    counts = lengths.copy()
    for row in rows:
        i = row['row']
        lengths[i] = row['first']
        counts[i] = len(row['choices'])
    c = menu['constants']
    assert np.array_equal(changed['lens'], old['lens']+counts)
    for key in ('dev', 'mask', 'memory'):
        if key in old:
            assert np.array_equal(old[key], changed[key])
    # All zero-weight decisions, STOPs, and references to earlier outputs.
    restored = changed['gold'].copy()
    shift = counts[restored[:, 0]]
    restored[:, 1] -= shift
    goal = restored[:, 3:]
    split = c + lengths[restored[:, 0], None]
    assert np.all((goal < split) | (goal >= split+shift[:, None]))
    goal -= (goal >= split) * shift[:, None]
    assert np.array_equal(restored, old['gold'])
    old_pos = np.cumsum(old['sizes']) - old['sizes']
    pos = np.cumsum(changed['sizes']) - changed['sizes']
    for i, (a, b) in enumerate(zip(ids, after, strict=True)):
        n = counts[i]
        before = old['wire'][a:a+old['lens'][i]]
        later = changed['wire'][b:b+changed['lens'][i]]
        if not n:
            assert np.array_equal(before, later)
            continue
        first = lengths[i]
        assert np.array_equal(before[:first], later[:first])
        assert (changed['types'][later[first:first+n]] == menu['classes'].index('vm.num')).all()
        for x, y in zip(before[first:], later[first+n:], strict=True):
            source = refs(old, x)
            target = refs(changed, y).copy()
            assert np.all((target[:, 0] < c+first) | (target[:, 0] >= c+first+n))
            target[target[:, 0] >= c+first, 0] -= n
            assert np.array_equal(source, target)
            if x == y:
                continue
            assert old['types'][x] == changed['types'][y]
            size = old['sizes'][x]
            assert size == changed['sizes'][y]
            for field in ('atoms', 'terms'):
                assert np.array_equal(old[field][old_pos[x]:old_pos[x]+size],
                                      changed[field][pos[y]:pos[y]+size])
            if 'vectors' in old:
                assert np.array_equal(old['vectors'][x], changed['vectors'][y])
    for row in rows:
        first = after[row['row']] + row['first']
        for offset, q in enumerate(row['choices']):
            symbol = changed['wire'][first+offset]
            assert refs(changed, symbol).tolist() == [[q['address'], role]]


class Overlay:
    """Materialize one parent pack at a time for the normal Batches loader."""

    def __init__(self, folder, expected=None, *, smoke_only=False):
        self.folder = Path(folder)
        self.hash = digest(self.folder/'overlay.json')
        if expected:
            assert self.hash == expected
        self.summary = read(self.folder/'overlay.json')
        s = self.summary
        assert s['parent'] == parent_hash and s['contract'] == contract
        assert s['implementation'] == implementation()
        assert s['complete'] or smoke_only
        self.parent = prior()
        if s['complete']:
            assert list(self.parent['sources']) == list(s['packs'])
            assert Counter(s['operations']['all']) == Counter(self.parent['operations'])
        for key in ('menu', 'symbols'):
            assert digest(self.folder/(key+'.json')) == s[key]
        self.header = read(self.folder/'menu.json')
        self.menu = self.header['menu']
        self.symbols = read(self.folder/'symbols.json')
        assert self.menu['dataset'] == contract and self.header['role'] == role

    def records(self, key):
        proof = self.summary['packs'][key]
        body = (self.folder/proof['file']).read_bytes()
        assert sha(body) == proof['evidence']
        uncompressed = gzip.decompress(body)
        assert sha(uncompressed) == proof['raw']
        rows = list(map(json.loads, uncompressed.splitlines()))
        assert len(rows) == proof['changedRows']
        assert sum(len(r['choices']) for r in rows) == proof['inserts']
        return rows

    def arrays(self, key, *, verify=False, vectors=True):
        proof = self.summary['packs'][key]
        checked = check_parent(key, self.parent['sources'][key], self.header)
        assert all(proof[field] == val for field, val in checked.items())
        a = inspect_arrays(key, vectors=vectors)
        assert signature(a['gold']) == proof['gold'] and not a['dev'].any()
        rows = self.records(key)
        if not verify:
            a.pop('atoms')
        result = materialize(a, rows, self.menu, self.symbols)
        if verify:
            verify_arrays(a, result, rows, self.menu)
        return result


def check(folder, *, vectors=False):
    overlay = Overlay(folder, smoke_only=True)
    counts = Counter()
    for path, token in overlay.summary['inputReadings'].items():
        assert digest(root.parent/path) == token, path
    for key, doc in overlay.summary['packs'].items():
        a = overlay.arrays(key, verify=True, vectors=vectors)
        counts.update(rows=len(a['lens']), steps=len(a['gold']), inserted=doc['inserts'])
        print('verified', key, doc['changedRows'], flush=True)
    totals = overlay.summary['totals']
    assert counts['rows'] == totals['rows'] and counts['steps'] == totals['decisions']
    assert counts['inserted'] == totals['inserts']
    print(compact(dict(sha256=overlay.hash, counts=dict(counts), vectors=vectors)))


if __name__ == '__main__':
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('command', choices=('smoke', 'build', 'check'))
    cli.add_argument('folder', type=Path)
    cli.add_argument('--pack', action='append', help='Source key for smoke, repeatable')
    cli.add_argument('--vectors', action='store_true', help='Compare original int8 bundles in check')
    args = cli.parse_args()
    assert not args.pack or args.command == 'smoke'
    if args.command != 'check':
        build(args.folder, args.pack or [smoke] if args.command == 'smoke' else None)
    if args.command != 'build':
        check(args.folder, vectors=args.vectors or args.command == 'smoke')
