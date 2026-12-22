"""Which operation sequences actually account for multi-call training rows?"""
from pathlib import Path
from collections import Counter,defaultdict
import hashlib,json,numpy as np
root=Path(__file__).resolve().parents[3]
folder=root/'tests/lineage/simulation/trunk59'
spec=json.loads((folder/'schedule.json').read_bytes())
totals=defaultdict(Counter)
for key,receipt in spec['sources'].items():
    p=root/'runs'/key
    ops=json.loads((p/'input4.json').read_bytes())['menu']['ops']
    with np.load(p/'input4.npz') as z:
        gold=z['gold']
        if 'mask' in z:gold=gold[z['mask']>0]
    byrow=[[] for _ in range(receipt['rows'])]
    for i,code in gold[:,[0,2]]:
        op=ops[code]
        if code and op.startswith('tool.draw-') and op!='tool.draw-find':
            byrow[i].append(op.split('tool.draw-')[1])
    for seq in byrow:
        if seq:totals[len(seq)][' '.join(seq)]+=1
for k,c in sorted(totals.items()):print(k,sum(c.values()),c.most_common(4))
with (folder/'sequences.json').open('x') as out:
    json.dump({k:dict(v.most_common()) for k,v in sorted(totals.items())},out,indent=2)
    out.write('\n')
