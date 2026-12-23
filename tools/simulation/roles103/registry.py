"""Enumerate graph roles reachable from graded training prefixes only.

The archive manifest and existing physical training packs are read-only.
No reader, network, development material or unselected source is opened.
"""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile

import numpy as np

here = Path(__file__).resolve().parent
root = here.parents[2]
runs = root/'runs'
lineage = root/'tests/lineage/simulation'
version = 'roles103.train-visible.v1'


def digest(path):
    h = sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def encode(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()


def token(x):
    return sha256(encode(x)).hexdigest()


def read(path):
    return json.loads(Path(path).read_bytes())


def dump(path, doc):
    path = Path(path)
    path.parent.mkdir(exist_ok=True, parents=True)
    with path.open('xb') as f:
        f.write(encode(doc)+b'\n')
    return digest(path)


def subpath(base, key):
    p = Path(key)
    assert not p.is_absolute() and '..' not in p.parts and p.parts
    return base/p


def parent_path(specs, mode):
    key = f"{mode}-mass38-{specs['parent']}-731.zip"
    return subpath(runs/'mass38', key)


def parent_info(specs, mode, source=None):
    path = Path(source) if source else parent_path(specs, mode)
    assert digest(path) == specs['parents'][mode]
    with ZipFile(path) as z:
        info = json.loads(z.read('manifest.json'))
    assert info['mode'] == mode and info['variant'] == 'twice'
    roles = info['roles']
    assert roles and len(set(roles)) == len(roles) and all(0 < r < 2**32 for r in roles)
    rows, width = info['tensors']['messages.weight']['shape']
    assert rows == 2*(len(roles)+1) and width > 0
    return info


def weights(key, entry):
    if 'weights' not in entry:
        return np.ones(entry['rows'], np.float32)
    path = subpath(lineage, entry.get('weightFile', 'lookup41/balanced45/'+Path(key).name+'.f32'))
    assert digest(path) == entry['weights']
    array = np.fromfile(path, dtype='<f4')
    assert array.shape == (entry['rows'],) and np.all(np.isfinite(array)) and np.all(array>=0)
    return array


def source(key, entry):
    """Return only the verified training pack named by this schedule."""
    folder = subpath(runs, key)
    header = read(folder/'input4.json')
    assert header['rows'] == entry['rows']
    assert header['trace'] == entry['trace'] == digest(folder/'input4.jsonl')
    if entry.get('accepted'):
        assert header['accepted'] == entry['accepted']
    packed = digest(folder/'input4.npz')
    if entry.get('packed'):
        assert packed == entry['packed']
    with np.load(folder/'input4.npz', allow_pickle=False) as z:
        assert not z['dev'].any()
        arrays = {k: z[k] for k in ('wire','gold','lens','edges','offset','dev')}
        if 'mask' in z.files:
            arrays['mask'] = z['mask']
    proof = dict(rows=entry['rows'], trace=entry['trace'], packed=packed,
                 header=digest(folder/'input4.json'), weights=entry.get('weights'))
    return arrays, header['menu'], proof


def number_by_id(codes, count):
    return {int(k):int(n) for k, n in zip(codes, count, strict=True) if n}


def graded(a, row_mass):
    """Exclusive end within each row of its last loss-bearing causal prefix.

    fit.loss masks the operation independently from supervised arguments.
    An operation-masked label with a real argument can still contribute.
    """
    y, lens = a['gold'], a['lens']
    assert len(lens) == len(row_mass) == len(a['dev']) and not a['dev'].any()
    assert len(a['wire']) == lens.sum()
    assert (lens>0).all() and y.ndim == 2 and y.shape[1] >= 4
    if len(lens):
        assert np.array_equal(np.unique(y[:, 0]), np.arange(len(lens)))
        assert np.all(y[1:, 0]>=y[:-1, 0])
        assert np.all((y[:, 1]>=0)&(y[:, 1]<lens[y[:, 0]]))
        assert ((y[1:, 0]!=y[:-1, 0]) | (y[1:, 1]>y[:-1, 1])).all()
    else:
        assert not len(y)
    mask = a.get('mask', np.ones(len(y), bool))
    assert mask.shape == (len(y),) and np.all(mask>=0)
    active = ((mask>0) | (y[:, 3:]>=0).any(axis=1)) & (row_mass[y[:, 0]]>0)
    last = np.full(len(lens), -1, np.int64)
    np.maximum.at(last, y[active, 0], y[active, 1])
    return active, last


def counts(a, constants, row_mass, inherited):
    """Count each source link once in the union of its row's graded prefixes."""
    active, last = graded(a, row_mass)
    y, length, wire = a['gold'], a['lens'], a['wire']
    edge, offset = a['edges'], a['offset']
    assert offset[0] == 0 and offset[-1] == len(edge)
    assert (np.diff(offset)>=0).all() and offset[1] == 0
    assert constants < len(offset)-1 and ((wire>=0)&(wire<len(offset)-1)).all()
    old = np.asarray(inherited, dtype=np.int64)
    codes, idx, every = np.unique(edge[:, 1], return_inverse=True, return_counts=True)
    assert np.all((codes>0)&(codes<2**32))
    dictionary = number_by_id(codes, every)
    if not active.any():
        return {}, {}, dictionary, dict(supervisedRows=0, graded=0, affected=0, first=0)
    # Symbol 0 is padding. Catalog symbols are 1..constants and appear
    # once per active request in addition to its visible dynamic wires.
    start = np.cumsum(length) - length
    position = np.arange(len(wire)) - np.repeat(start, length)
    before = y[np.r_[True, y[1:, 0]!=y[:-1, 0]], 1]
    head = np.where(last<0, -1, before)
    symbol = np.repeat(np.arange(len(offset)-1), np.diff(offset))
    missing = ~np.isin(codes, old)
    has_new = np.bincount(symbol[missing[idx]], minlength=len(offset)-1)>0
    static = has_new[1:constants+1].any()

    def visible(end):
        present = position < np.repeat(end, length)
        multiplicity = np.bincount(wire[present], minlength=len(offset)-1)
        multiplicity[1:constants+1] += (end>=0).sum()
        frequency = np.bincount(idx, weights=multiplicity[symbol], minlength=len(codes)).astype(np.int64)
        rows = np.logical_or.reduceat(has_new[wire] & present, start)
        if static:
            rows |= end>=0
        return number_by_id(codes, frequency), int(rows.sum())

    total, changed = visible(last)
    first, start_changed = visible(head)
    assert set(first) <= set(total) <= set(dictionary) and start_changed <= changed
    stats = dict(supervisedRows=int((last>=0).sum()), graded=int(active.sum()),
                 affected=changed, first=start_changed)
    return total, first, dictionary, stats


def validate(doc):
    assert doc['version'] == version
    before, added = doc['before'], doc['added']
    assert before and len(set(before)) == len(before)
    assert added == sorted(set(added)-set(before))
    assert all(isinstance(k, int) and 0<k<2**32 for k in before+added)
    assert doc['roles'] == [*before, *added]
    visible = {r['code'] for r in doc['coverage'] if r['links']}
    assert set(added) == visible-set(before)
    assert len(doc['coverage']) == len({r['code'] for r in doc['coverage']})
    assert doc['rows'] == sum(p['rows'] for p in doc['packs'].values())
    assert doc['stats'] == dict(sum((Counter(p['stats']) for p in doc['packs'].values()), Counter()))
    assert doc['parametersAdded'] == 2*doc['width']*len(added)
    return doc


def build(stage='pairs96', mode='wireVSS', parent=None):
    file = subpath(lineage, stage)/'schedule.json'
    specs = read(file)
    assert specs['stage'] == stage and specs['sources']
    archive = parent_info(specs, mode, parent)
    roles = archive['roles']
    frequencies, initial, declared = Counter(), Counter(), Counter()
    packs = {}
    for key, entry in specs['sources'].items():
        a, menu, proof = source(key, entry)
        assert len(a['lens']) == entry['rows']
        live, first, dictionary, stats = counts(a, menu['constants'], weights(key, entry), roles)
        frequencies.update(live)
        initial.update(first)
        declared.update(dictionary)
        packs[key] = {**proof, 'dataset':menu['dataset'], 'stats':stats,
                      'activeRoles':len(live), 'counts':token([live,first,dictionary])}
    appended = sorted(set(frequencies)-set(roles))
    width = archive['tensors']['messages.weight']['shape'][1]
    coverage = [dict(code=r, links=frequencies[r], initially=initial[r], dictionary=declared[r])
                for r in sorted(declared)]
    doc = dict(version=version, stage=stage, schedule=digest(file), mode=mode, parent=specs['parents'][mode],
               sources=token(specs['sources']), dataset=archive['dataset'], width=width,
               before=roles, added=appended, roles=roles+appended, rows=specs['rows'],
               stats=dict(sum((Counter(p['stats']) for p in packs.values()), Counter())),
               coverage=coverage, packs=packs, parametersAdded=len(appended)*width*2)
    return validate(doc)


def report(doc):
    unused = [r['code'] for r in doc['coverage'] if not r['links'] and r['code'] not in doc['before']]
    return dict(rows=doc['rows'], inherited=len(doc['before']), added=len(doc['added']),
                unusedUnknown=unused, extra=doc['parametersAdded'], **doc['stats'])


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cmd = cli.add_subparsers(dest='command', required=True)
    create = cmd.add_parser('build')
    create.add_argument('stage')
    create.add_argument('output', type=Path)
    create.add_argument('--mode', default='wireVSS', choices=('wireVSS','toolVSS'))
    check = cmd.add_parser('verify')
    check.add_argument('output', type=Path)
    for parser in (create, check):
        parser.add_argument('--parent', type=Path)
    args = cli.parse_args()
    if args.command == 'build':
        doc = build(args.stage, args.mode, args.parent)
        dump(args.output, doc)
    else:
        doc = validate(read(args.output))
        assert encode(build(doc['stage'], doc['mode'], args.parent)) == encode(doc)
    print(json.dumps(dict(sha256=digest(args.output), **report(doc)), indent=2))
