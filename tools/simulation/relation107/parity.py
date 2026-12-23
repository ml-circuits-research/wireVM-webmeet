"""Compare a complete pairs96 source to a fresh native projection, no weights."""
import argparse
from contextlib import redirect_stdout
import json
from pathlib import Path
from subprocess import PIPE, Popen
import sys

import numpy as np

here = Path(__file__).resolve().parent
if not __package__:
    sys.path.insert(0, str(here.parent))
from quantity100.training import digest, read, root, runs, traces
from relation107.adapter import Training, menu_digest, overlay_digest
from relation107.patch import gather


def verify_arrays(old, live, constants):
    for k in ('memory','gold','lens','dev'):
        np.testing.assert_array_equal(old[k], live[k], err_msg=k)
    # Symbol IDs are internal dictionary addresses. Compare the content of
    # every address pair actually seen by the model, including public wires.
    table = np.arange(constants+1)
    ids = np.column_stack([np.r_[table, a['wire']] for a in (old, live)])
    x, y = np.unique(ids, axis=0).T
    for k in ('types','sizes','vectors'):
        np.testing.assert_array_equal(old[k][x], live[k][y], err_msg=k)
    starts = [np.cumsum(a['sizes'])-a['sizes'] for a in (old, live)]
    sizes = old['sizes'][x]
    left, right = gather(starts[0][x], sizes), gather(starts[1][y], sizes)
    for k in ('terms','atoms'):
        np.testing.assert_array_equal(old[k][left], live[k][right], err_msg=k)
    links = np.diff(old['offset'])[x]
    np.testing.assert_array_equal(links, np.diff(live['offset'])[y])
    before = old['edges'][gather(old['offset'][x], links)]
    after = live['edges'][gather(live['offset'][y], links)]
    np.testing.assert_array_equal(before, after)
    return dict(positions=int(live['lens'].sum()), symbols=len(x), decisions=len(live['gold']))


def compare(loader, name):
    from fit import pack, read as response
    key = 'mass38/'+name
    entry = loader.original[key]
    lock = read(runs/key/'overlap.json')
    scene = runs/name/'scene.jsonl'
    assert digest(scene) == lock['accepted'] == entry['accepted']
    blocked = set(lock['excludeParents'])
    with scene.open() as stream:
        rows = [r for r in map(json.loads, stream) if r['parent'] not in blocked]
    assert len(rows) == entry['rows']
    for row, recorded in zip(rows, traces(key, entry), strict=True):
        assert all(row[k] == recorded[k] for k in ('id','writer','parent'))
        assert not row['history'] and row['split'] == 'train' and row['sourceOrder']
    memory = []
    with Popen(['node', here/'parity.mjs'], stdin=PIPE, stdout=PIPE, text=True) as child:
        header = response(child)
        assert header['config'] == loader.menu
        with redirect_stdout(sys.stderr):
            native = pack(child, header, rows, memory=memory, retain_atoms=True)
        child.stdin.close()
        assert child.wait() == 0
    native['memory'] = np.asarray(memory)
    projected = loader.overlay.arrays(key, verify=True)
    assert len(projected['lens']) == len(rows)
    proof = verify_arrays(projected, native, loader.menu['constants'])
    return dict(proof, key=key, scene=entry['accepted'], trace=entry['trace'], rows=len(rows),
                aliases=loader.overlay.summary['packs'][key]['inserts'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('name', nargs='*', choices=[f'contrasts96-{i}' for i in range(5)])
    args = parser.parse_args()
    loader = Training()
    results = [compare(loader, name) for name in args.name]
    assert results
    paths = ['tools/simulation/relation107/'+k for k in (
        'parity.py','parity.mjs','adapter.py','runtime.mjs','relation.mjs','patch.py')]
    paths += ['tools/context/encode.mjs','tools/context/fit.py','wireVMTools/common/vm.mjs','models/common/exchanges.mjs']
    print(json.dumps(dict(policyRun=False, readerRun=False, forced=True, menu=menu_digest, overlay=overlay_digest,
                          implementation={k:digest(root/k) for k in paths}, packs=results), indent=2))
