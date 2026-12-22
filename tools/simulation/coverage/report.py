"""Compare the required strata without using the development results."""
from pathlib import Path
import json,sys
ledger=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/coverage'
read=lambda name:json.loads((ledger/(name+'.json')).read_bytes())
a,b,c=map(read,['original','rehearsal','scene'])
assert all(r['turns']==r['operations']['STOP']['chosen'] for r in (a,b,c))
assert a['missing']==b['missing'] and not c['missing']
data=[{t['stratum']:t for t in r['reuse']} for r in (a,b,c)]
assert set(data[0])==set(data[1])==set(data[2])
lines=['# Can the model learn both choices?', '',
       'This is a count of training labels. The original stories and the two final schedules have different sizes. Every cell gives uses of the same object followed by uses of a different object. For arrows either prior endpoint counts as a previous object. The number of available addresses includes typed objects published by earlier calls.','',
       '| Prior operation → slot | Call | Choices | Earlier choices | Original | Repeated | Expanded |',
       '|---|---:|---:|---:|---:|---:|---:|']
for key in sorted(data[0]):
    prior,role,pos,slots,n=key.split('/')
    v=[t[key] for t in data]
    cells=[f"{r['same']} / {r['different']}" for r in v]
    lines.append('| '+' | '.join([prior+' → '+role,pos,slots,n]+cells)+' |')
lines+=['','## What is still missing','',
        'The new set covers the 22 missing directions in these 24 strata. Five drawing operations occur in the labels. Other reachable operations still have zero examples here. The policy can forget how to respond to a factual question, handle a new interview, request clarification, or edit more general diagrams. This check does not imply that a model can solve the tasks.','',
        'The 1,161 original requests have 4,575 decisions including STOP. The two augmented schedules have 2,488 requests each. The repeated control has 12,300 decisions, the expanded one 11,805. Shorter counterfactuals stop at the altered action. Earlier family histories stay together.','',
        '[Original totals](original.json) · [Repeated control](rehearsal.json) · [Expanded totals](scene.json) · [Extract the cross tables](../../../tools/simulation/coverage/table.py)','']
s='\n'.join(lines)
p=ledger/'comparisons.md'
if '--check' in sys.argv:assert s==p.read_text()
else:
    with p.open('x') as f:f.write(s)
