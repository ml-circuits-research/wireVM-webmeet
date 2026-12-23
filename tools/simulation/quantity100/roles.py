"""Graph-role coverage on the unmodified pairs96 training inputs only.

All numeric field IDs are derived from the checked schema and shared encoder.
Counts describe visibility before the first policy decision, not correctness.
"""
from collections import Counter, defaultdict
from zipfile import ZipFile
import json
from subprocess import check_output

import numpy as np

if __package__:
    from .adapter import Training
    from .controls import parent_manifest
    from .training import compact, digest, root, runs
    from .patch import boundaries, seed
else:
    from adapter import Training
    from controls import parent_manifest
    from training import compact, digest, root, runs
    from patch import boundaries, seed


def names(overlay, width, wanted):
    runtime = root/'models/common/assets/runtime.zip'
    assert digest(runtime) == overlay.header['checks']['runtime']
    with ZipFile(runtime) as z:
        meta = json.loads(z.read('menu'))
    fields = {**meta['initial']['profile']['fields'], **meta['extension']['fields'],
              **meta['numeric']['fields']}
    for op, slots in zip(overlay.menu['ops'], overlay.menu['slots'], strict=True):
        if op and op not in fields:
            fields[op] = {slot: {'kind': ['ref']} for slot in slots}
    # The joint menu extends the base editor ZIP. Decode its extra result
    # fields using the same published SOP schema parser, without a reader.
    extra = check_output(['node', '--input-type=module', '-e', """
      import {readFileSync} from 'node:fs'
      import {parse} from './wireVMTools/common/parser.mjs'
      const path='../sop-llm-dataset/schemas/profiling/worlds/editor/'
      const rows=['interview','interview-context'].flatMap(k=>
        parse(readFileSync(path+k+'/profile.sop','utf8')).filter(w=>w.type==='core.slot'))
      console.log(JSON.stringify(rows.map(w=>w.attrs)))
    """], cwd=root)
    for item in json.loads(extra):
        fields.setdefault(item['of'][0], {})[item['key'][0]] = item
    result = {}
    for key, table in fields.items():
        for role, spec in table.items():
            if 'ref' not in spec.get('kind', []):
                continue
            for index in range(width if 'many' in spec else 1):
                value = seed('r'+compact([key, role, 'ref', index]))
                if value in wanted:
                    decoded = (key+'.'+role, index)
                    assert result.setdefault(value, decoded) == decoded
    return result


def subsets(overlay, known):
    """One count per logical request and field, independent of fanout."""
    dictionaries, seen, first, hosted = Counter(), Counter(), Counter(), Counter()
    pairs = []
    maximum = 0
    for serial, key in enumerate(overlay.original):
        with np.load(runs/key/'input4.npz') as src:
            assert not src['dev'].any()
            start, steps = boundaries(src)
            maximum = max(maximum, int(src['sizes'].max()))
            controls = src['gold']
            cut = start+controls[steps[:-1], 1]
            codes = src['edges'][:, 1]
            ids = np.flatnonzero(~np.isin(codes, known))
            if not len(ids):
                continue
            edges = codes[ids]
            owners = np.searchsorted(src['offset'], ids, side='right')-1
            dictionaries.update(edges.tolist())
            catalog = owners <= overlay.menu['constants']
            hosted.update(edges[catalog].tolist())
            if not len(start):
                continue
            groups = defaultdict(set)
            for owner, role in zip(owners[~catalog].tolist(), edges[~catalog].tolist(), strict=True):
                groups[owner].add(role)
            wires = src['wire']
            at = np.flatnonzero(np.isin(wires, list(groups)))
            where = np.searchsorted(start, at, side='right')-1
            selected = defaultdict(set)
            for symbol, row, is_input in zip(wires[at].tolist(), where.tolist(),
                                              (at<cut[where]).tolist(), strict=True):
                for code in groups[symbol]:
                    seen[code] += 1
                    if is_input:
                        first[code] += 1
                        selected[row].add(code)
            op_mask = src['mask']>0 if 'mask' in src.files else np.ones(len(controls), bool)
            for row, choices in selected.items():
                sl = slice(steps[row], steps[row+1])
                ops = controls[sl][op_mask[sl], 2]
                pairs.append((serial, row, choices, set(ops.tolist())))
    return dictionaries, seen, first, hosted, pairs, maximum


def coverage(q):
    parent = parent_manifest(q)
    codes = parent['roles']
    dictionary, used, live, catalog, assignments, width = subsets(q, codes)
    typed = names(q, width, dictionary)
    results = {}
    instances = defaultdict(set)
    for k in dictionary:
        family, _ = typed.get(k, ('unresolved', k))
        instances[family].add(k)
    for family in sorted(instances, key=lambda k: -sum(dictionary[x] for x in instances[k])):
        members = instances[family]
        orders = sorted(typed[k][1] if k in typed else k for k in members)
        selected = [ops for _, _, choices, ops in assignments if not members.isdisjoint(choices)]
        draw = {i for i, name in enumerate(q.menu['ops']) if name and name.startswith('tool.draw-')}
        lookup = q.menu['ops'].index('tool.draw-find')
        results[family] = {
            'indices': orders, 'dictionaryEdges': sum(dictionary[k] for k in members),
            'catalogDictionaryEdges': sum(catalog[k] for k in members),
            'wireLinks': sum(used[k] for k in members), 'inputLinks': sum(live[k] for k in members),
            'inputRows': len(selected), 'withDrawOperation': sum(not draw.isdisjoint(x) for x in selected),
            'withDrawFind': sum(lookup in x for x in selected)}
    return dict(overlay=q.overlay.hash, parent=q.parents['wireVSS'], inheritedRoles=len(codes),
                defaults=len(dictionary), unresolved=len(dictionary)-len(typed),
                dictionaryEdges=dictionary.total(), catalogDictionaryEdges=catalog.total(),
                requests=q.overlay.summary['totals']['rows'], affectedInputs=len(assignments),
                families=results)


if __name__ == '__main__':
    print(json.dumps(coverage(Training()), indent=2))
