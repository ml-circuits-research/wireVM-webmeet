"""Reconcile archived training counts with the current split policy. No models or fits."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
from fractions import Fraction
import json
import sys
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'models/common/training'))
from data import training_groups, PIN

policy=json.loads((root/'models/splits.json').read_bytes())
report={}
for split in ('train','dev'):
    totals=Counter()
    excluded=Counter()
    h=sha256()
    for group in training_groups(policy['modules']+['misc'],[split]):
        name=group[0].get('module','common')
        n=sum(t.get('example')!='context' for t in group)
        totals[name]+=n
        if any('tool.dialog-reply' in t['calls'] for t in group):
            excluded['includesMisc']+=n
        elif group[0]['source'] in PIN['weak_labels']:
            excluded['weak']+=n
        else:
            excluded['verified']+=n
        h.update((json.dumps(group,sort_keys=True,separators=(',',':'))+'\n').encode())
    report[split]=dict(targets=totals,total=sum(totals.values()),byScope=excluded,sha256=h.hexdigest())
train=report['train']['targets']
dev=report['dev']['targets']
assert set(train)==set(dev)=={'common',*PIN['supplements']}
ratio=Fraction(dev['common'],train['common'])
presentations={k:round(dev[k]/ratio) for k in train}
report.update(presentations=presentations,total=sum(presentations.values()))
print(json.dumps(report,indent=2))
