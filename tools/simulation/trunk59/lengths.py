"""Count supervised tool calls in the actual joint packs, independent of the predictions."""
from pathlib import Path
import json,hashlib
import numpy as np
from collections import Counter,defaultdict
root=Path(__file__).resolve().parents[3]
folder=root/'tests/lineage/simulation/trunk59'
spec=json.loads((folder/'schedule.json').read_bytes())
totals=defaultdict(Counter)
packs={}
for key,receipt in spec['sources'].items():
    p=root/'runs'/key
    meta=json.loads((p/'input4.json').read_bytes())
    raw=(p/'input4.jsonl').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==receipt['trace']
    n=receipt['rows']
    with np.load(p/'input4.npz') as z:
        gold=z['gold']
        if 'mask' in z:gold=gold[z['mask']>0]
    codes=meta['menu']['ops']
    byrow=[[] for _ in range(n)]
    for i,code in gold[:,[0,2]]:
        if code:byrow[i].append(codes[code])
    report=defaultdict(Counter)
    for r,calls in zip(map(json.loads,raw.splitlines()),byrow,strict=True):
        ctx=r.get('context',r)
        history=ctx.get('history')
        kind='unknown' if history is None else ('withHistory' if history else 'noHistory')
        work=[op for op in calls if op!='tool.draw-find']
        drawing=[op for op in work if op.startswith('tool.draw-')]
        for name,count in [('all',len(work)),('drawing' if drawing else 'noDrawing',len(drawing))]:
            for counter in [totals,report]:
                counter[name][count]+=1
                counter[name+'-'+kind][count]+=1
        if drawing and len(work)==len(drawing):
            totals['drawingOnly'][len(work)]+=1
            totals['drawingOnly-'+kind][len(work)]+=1
    packs[key]=report
assert sum(totals['all'].values())==spec['rows']
assert sum(k*n for k,n in totals['all'].items())==sum(n for k,n in spec['operations'].items() if k not in ('STOP','tool.draw-find'))
with (folder/'lengths.json').open('x') as out:
    json.dump(dict(method='Unmasked calls except STOP and draw-find. Drawing counts only draw operations. No history does not prove a one-turn document.',totals=totals,sources=packs),out,indent=2)
    out.write('\n')
print(dict(totals))
