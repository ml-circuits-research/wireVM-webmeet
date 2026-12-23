"""Count observed controls in the frozen drawing labels. No model calls."""
from collections import Counter
from zipfile import ZipFile
import json

import numpy as np

if __package__:
    from .adapter import Training, bind_roles
    from .training import digest, runs
    from .patch import role, seed
else:
    from adapter import Training, bind_roles
    from training import digest, runs
    from patch import role, seed


def parent_manifest(overlay):
    file = runs/'mass38'/f'wireVSS-mass38-{overlay.stage}-731.zip'
    assert digest(file) == overlay.parents['wireVSS']
    with ZipFile(file) as z:
        return json.loads(z.read('manifest.json'))


def audit(overlay):
    info = parent_manifest(overlay)
    menu = overlay.menu
    names = ('tool.draw-node', 'tool.draw-rename', 'tool.draw-group')
    indices = [menu['ops'].index(op) for op in names]
    public = menu['constants']
    value = overlay.classes.index('vm.value')
    totals, control, roles, unrelated = Counter(), Counter(), set(), Counter()
    numeric = {seed('v'+k) for k in overlay.overlay.symbols}
    codes = info['roles']
    assert role not in codes
    assert info['dataset'] == overlay.header['baseline']['dataset']
    assert info['tensors']['messages.weight']['shape'] == [2*(len(codes)+1), 192]
    assert info['tensors']['op.weight']['shape'] == [len(menu['ops']), 192]
    assert info['tensors']['role.weight']['shape'] == [len(menu['ops'])*max(map(len, menu['slots'])), 192]
    for key in overlay.original:
        path = runs/key/'input4.npz'
        with np.load(path, allow_pickle=False) as z:
            assert not z['dev'].any()
            old = z['edges'][:, 1]
            local, hits = np.unique(old, return_counts=True)
            assert role not in local
            roles.update(local.tolist())
            for k, count in zip(local.tolist(), hits.tolist()):
                if k not in codes:
                    unrelated[k] += count
            rows = {r['row']: r['choices'] for r in overlay.overlay.records(key)}
            totals['offered'] += len(rows)
            totals['multi'] += sum(len(r)>1 for r in rows.values())
            totals['digit'] += sum(any(x['source']=='digit' for x in r) for r in rows.values())
            totals['word'] += sum(any(x['source']=='word' for x in r) for r in rows.values())
            gold = z['gold']
            if 'mask' in z.files:
                gold = gold[z['mask']>0]
            goals = gold[np.isin(gold[:, 2], indices)]
            if not len(goals):
                continue
            starts = np.cumsum(z['lens']) - z['lens']
            pos = np.cumsum(z['sizes']) - z['sizes']
            types, wire, atoms = z['types'], z['wire'], z['atoms']
            for decision in goals:
                row, step, op = map(int, decision[:3])
                name = menu['ops'][op]
                arg = decision[3+menu['slots'][op].index('name')]
                assert arg >= 0 and arg < step + public
                category = name.split('-')[-1]
                control[category+'/all'] += 1
                if arg < public:
                    control[category+'/public'] += 1
                    continue
                symbol = wire[starts[row]+arg-public]
                assert types[symbol] == value
                address = pos[symbol] + 3
                assert atoms[address, 0] == seed('r["vm.value","text","str",0]')
                label = int(atoms[address, 1])
                if label in numeric:
                    control[category+'/matchesAnyOfferedInteger'] += 1
                if row not in rows:
                    continue
                control[category+'/withNumber'] += 1
                by_source = {x['source'] for x in rows[row] if x['slotValue']==label}
                for source in by_source:
                    control[category+'/sameLiteral/'+source] += 1
                if not by_source:
                    control[category+'/otherLiteral'] += 1
    # Training maps dictionary-specific (sorted) edge IDs into the exact
    # JS archive order, with all older unknown IDs still assigned to zero.
    class Fake:
        pass
    batch = Fake()
    batch.roles = sorted(roles | {role})
    batch.edges = np.array([[0, i+1] for i in range(len(batch.roles))], np.int32)
    target = [*codes, role]
    js = {r: i+1 for i, r in enumerate(target)}
    expected = [js.get(k, 0) for k in batch.roles]
    bind_roles(batch, target)
    assert batch.edges[:, 1].tolist() == expected
    assert batch.roles == target and js[role] == len(target)
    assert totals['offered'] == overlay.overlay.summary['totals']['changedRows']
    return dict(overlay=overlay.overlay.hash, role=role, inheritedRoles=len(codes),
                trainingRoles=len(roles), unknownRoleCodes=len(unrelated),
                unknownDictionaryEdges=unrelated.total(), addedRoleIndex=js[role],
                totalRows=overlay.overlay.summary['totals']['rows'],
                choiceRows=dict(totals), names=dict(control))


if __name__ == '__main__':
    print(json.dumps(audit(Training()), indent=2))
