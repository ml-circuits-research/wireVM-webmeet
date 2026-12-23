"""Freeze equality edges on the original, training-only wireVSS schedule."""
from collections import Counter
from pathlib import Path
import sys

import numpy as np

if not __package__:
    sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from match110.links import VERSION, arrays
from roles103.registry import digest, dump, lineage, parent_path, read, root, runs, token
from quantity100.patch import boundaries


def inventory(key, entry, out, ordinal):
    src = runs/key
    meta = read(src/'input4.json')
    physical = src/'input4.npz'
    assert digest(src/'input4.jsonl') == meta['trace'] == entry['trace']
    assert entry['rows'] == meta['rows']
    with np.load(physical, allow_pickle=False) as z:
        a = {k:z[k] for k in ('wire','gold','lens','types','sizes','offset','atoms','edges','memory')}
        assert not z['dev'].any()
    c = meta['menu']['constants']
    sizes, edges = arrays(a,c)
    assert len(sizes) == entry['rows'] and sizes.sum() == len(edges)
    _, step = boundaries(a)
    active = np.repeat(np.arange(len(sizes)), sizes)
    assert np.all(edges[:,0] < a['gold'][step[active],1])
    assert np.all(edges[:,1] < a['memory'][active])
    direct = {int(i) for i in active[edges[:,2]%2 == 0]}
    linked = set(active.tolist())
    cases = Counter(rows=len(sizes), linked=len(linked), exactLiteral=len(direct),
                    edges=len(edges), sourceEdges=int((edges[:,2]%2).sum()))
    name = f'pack-{ordinal:03d}.npz'
    kinds = Counter(map(int,edges[:,2]))
    with (out/name).open('xb') as f:
        np.savez_compressed(f,sizes=sizes,edges=edges)
    record = dict(physical=digest(physical), trace=meta['trace'], packed=digest(out/name), file=name,
                  counts=cases, positions=int(a['lens'].max(initial=0)))
    # Count the alignment signal after constructing every edge independently
    # of all labels. Training row IDs and addresses are only used for reporting.
    index = {int(i) for i in np.flatnonzero(sizes)}
    by_row = {}
    for i,(src,dst,role) in zip(active,edges,strict=True):
        if not role % 2:
            by_row.setdefault(int(i),set()).add(c+int(src))
    gold = a['gold']
    for pos, op in enumerate(meta['menu']['ops']):
        if op != 'tool.draw-find':
            continue
        for i, _, _, ptr, *_ in gold[gold[:,2] == pos]:
            cases['lookups'] += 1
            cases['lookupWithLinks'] += int(i in index)
            cases['lookupWithLiteral'] += int(i in direct)
            cases['selectedExact'] += int(ptr in by_row.get(int(i), ()))
    return record, kinds


def build(control, out, limit=None):
    out.mkdir(parents=True)
    schedule = lineage/control/'schedule.json'
    spec = read(schedule)
    parent = parent_path(spec,'wireVSS')
    assert digest(parent) == spec['parents']['wireVSS']
    assert spec['stage'] == control and spec['parent'] == 'order74'
    keys = list(spec['sources'])[:limit]
    roles, counts, packs = Counter(), Counter(), {}
    for i, key in enumerate(keys):
        item, extra = inventory(key,spec['sources'][key],out,i)
        roles.update(extra)
        counts.update(item['counts'])
        packs[key] = item
        print(i, key, item['counts']['rows'], item['counts']['edges'], flush=True)
    if limit is None:
        assert counts['rows'] == spec['rows'] and counts['lookups'] == spec['operations']['tool.draw-find']
    files = {str(p.relative_to(root)):digest(p) for p in [Path(__file__).resolve(),Path(__file__).with_name('links.py').resolve()]}
    result = dict(version=VERSION, control=control, complete=limit is None, schedule=digest(schedule),
                  parent=digest(parent), sources=token(spec['sources']), methods=files, counts=counts,
                  roles=sorted(roles), byRole=dict(sorted(roles.items())), packs=packs)
    print(dump(out/'registry.json',result), counts, flush=True)


if __name__ == '__main__':
    build(sys.argv[1],Path(sys.argv[2]),int(sys.argv[3]) if len(sys.argv)>3 else None)
