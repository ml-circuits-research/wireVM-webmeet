"""Count verified editor train trajectories, excluding development, weak and context-only targets."""
from collections import Counter
from pathlib import Path
import sys,json
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'models'))
from common.training.data import PIN,training_groups
p=json.loads((ROOT/'models/splits.json').read_text())
lengths=Counter()
turns=Counter()
sources=Counter()
mixtures=Counter()
targets=Counter()
for group in training_groups(p['modules'],splits=('train',)):
    source=group[0]['source']
    if source in PIN['weak_labels']:continue
    rows=[r for r in group if r.get('example')!='context']
    if not rows:continue
    lengths[len(group)]+=1
    turns[len(rows)]+=1
    sources[source]+=len(rows)
    kinds=set()
    for r in rows:
        calls=r['calls']
        row=set()
        if 'tool.draw-' in calls:row.add('diagram')
        if 'tool.dialog-' in calls or 'tool.frame-' in calls or 'tool.identity-' in calls:row.add('facts-or-clarification')
        if 'tool.knowledge-' in calls:row.add('knowledge')
        if 'tool.profile-' in calls:row.add('axes')
        kinds.update(row)
        targets['+'.join(sorted(row)) or 'other']+=1
    mixtures['+'.join(sorted(kinds)) or 'other']+=1
assert sum(targets.values())==672557
print(json.dumps(dict(recipe='verified',split='train',rows=sum(targets.values()),sessions=sum(turns.values()),
                      sessionLength=lengths,labelsPerSession=turns,rowsBySource=sources,
                      operationsPerSession=mixtures,operationsPerTurn=targets),indent=2))
