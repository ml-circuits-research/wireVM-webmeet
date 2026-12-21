"""Count excluded drawing targets before translation, separating owners and effects."""
import csv
import json
import sys
from pathlib import Path
from collections import Counter
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'models/common/training'))
from data import DATA, RESERVED, groups, locate, PIN
owners={r['source']:locate('datasets/assistant/editor-circuits-v1/'+r['source']).parents[2].name
        for r in csv.DictReader((DATA/'manifest.csv').read_text().splitlines())}
byOwner,byReason,withDrawing,creations={},{},{},{}
for g in groups(['train']):
    owner=owners[g[0]['source']]
    flag=('misc' if owner=='misc' else
          'reserved' if any(RESERVED.search(r['calls']) for r in g) else
          'dependsOnMisc' if any('tool.dialog-reply' in r['calls'] for r in g) else
          'weak' if g[0]['source'] in PIN['weak_labels'] else 'verified')
    for r in g:
        byOwner.setdefault(owner,Counter())[flag]+=1
        kind='context' if r['example']=='context' else 'target'
        byReason.setdefault(flag,Counter())[kind]+=1
        if kind=='context':continue
        calls=[w for w in r['calls'].split() if w.startswith('tool.draw-')]
        if calls:
            withDrawing.setdefault(flag,Counter())[owner]+=1
            count=sum(c in {'tool.draw-node','tool.draw-shape','tool.draw-copy'} for c in calls)
            creations.setdefault(flag,Counter())[count]+=1
assert sum(byOwner['diagram'].values())==430841
print(json.dumps(dict(edition=PIN['edition']['manifest'],baseByOwner=byOwner,baseByReason=byReason,
                      targetsWithDrawing=withDrawing,creationOperations=creations),sort_keys=True,indent=2))
