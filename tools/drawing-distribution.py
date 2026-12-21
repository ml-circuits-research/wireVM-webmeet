"""Count literal training programs. This is an offline audit and cannot select an action."""
from collections import Counter
from pathlib import Path
import hashlib,json,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'models/common/training'))
from data import training_groups,PIN
policy=json.loads((ROOT/'models/splits.json').read_text())
all_targets=Counter()
bins={k:{name:Counter() for name in ('calls','nodes','arrows','source','turn','labels','shape','repeatedNodesAndArrows')} for k in ('verified','weak')}
for group in training_groups(policy['modules'],['train']):
    kind='weak' if group[0]['source'] in PIN['weak_labels'] else 'verified'
    for r in group:
        if r.get('example')=='context':continue
        all_targets[kind]+=1
        types=[v for v in r['calls'].split() if v.startswith('tool.')]
        if not any(t.startswith('tool.draw-') for t in types):continue
        a=bins[kind]
        a['calls'][len(types)]+=1
        a['source'][r['source']]+=1
        a['turn'][int(r['turn'])]+=1
        n=types.count('tool.draw-node')
        arrows=types.count('tool.draw-arrow')
        a['nodes'][n]+=1
        a['arrows'][arrows]+=1
        a['labels'].update(set(types))
        a['shape'][' '.join(types)]+=1
        a['repeatedNodesAndArrows'][str((n,arrows))]+=1
assert all_targets=={'verified':672557,'weak':10853}
print(json.dumps(dict(edition=PIN['edition']['manifest'],allTargets=all_targets,drawing=bins),sort_keys=True,indent=2))
