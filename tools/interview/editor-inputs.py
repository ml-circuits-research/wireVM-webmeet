"""Reconcile every input row with the exact verified replay generator."""
from collections import Counter
import json
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'models/common/training'))
from data import groups,training_groups,PIN,locate,DATA,RESERVED
import csv
owners={r['source']:locate('datasets/assistant/editor-circuits-v1/'+r['source']).parents[2].name
        for r in csv.DictReader((DATA/'manifest.csv').read_text().splitlines())}
policy=json.loads((root/'models/splits.json').read_text())
base=Counter()
modules=Counter()
extra=Counter()
bySource=Counter()
included=Counter()
def reason(g):
    if owners[g[0]['source']] not in policy['modules']:return 'moduleExcluded'
    if any(RESERVED.search(r['calls']) for r in g):return 'reservedContract'
    if any('tool.dialog-reply' in r['calls'] for r in g):return 'dependsOnMisc'
    if g[0]['source'] in PIN['weak_labels']:return 'weak'
    return 'verified'
for g in groups(['train']):
    flag=reason(g)
    modules[owners[g[0]['source']]]+=len(g)
    for r in g:
        kind='context' if r['example']=='context' else 'target'
        base[flag+'.'+kind]+=1
        if flag=='verified':included[(r['source'],kind)]+=1
assert sum(base.values())==PIN['edition']['rows']['train']
for g in training_groups(policy['modules'],['train']):
    if g[0]['source'] in PIN['weak_labels']:continue
    for r in g:
        kind='context' if r.get('example')=='context' else 'target'
        if r['source'] in PIN['supplements']:extra[kind]+=1
        else:included[(r['source'],kind)]-=1
        if kind=='target':
            bySource[r['source']]+=1
            print(json.dumps(r['syntax'],ensure_ascii=False))
assert all(v==0 for v in included.values())
assert base['verified.target']+extra['target']==sum(bySource.values())==672557
with open(sys.argv[1],'x') as f:
    json.dump(dict(edition=PIN['edition']['manifest'],base=base,baseByModule=modules,supplements=extra,
                   verifiedBySource=bySource,verifiedTotal=sum(bySource.values())),f,indent=2,sort_keys=True)
    f.write('\n')
