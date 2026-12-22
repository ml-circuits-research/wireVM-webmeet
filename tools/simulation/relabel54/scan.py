"""Locate all slots addressing existing objects in the packed gold, across every source."""
from pathlib import Path
import json,hashlib
from collections import Counter
import numpy as np
root=Path(__file__).resolve().parents[3]
base=root/'runs'
out=root/'tests/lineage/simulation/relabel54'
read=lambda p:json.loads(p.read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
classes=read(out.parent/'coverage/classes.json')['classes']
objects={'draw.node','draw.edge','draw.group'}
def scan(path,expected):
    c=read(path.with_suffix('.json'))
    assert expected==c['trace']==sha(path.with_suffix('.jsonl').read_bytes())
    ops=c['menu']['ops']
    n=c['menu']['constants']
    with np.load(path.with_suffix('.npz')) as z:
        gold,wire,typ,lens,world=[z[k] for k in ('gold','wire','types','lens','memory')]
    positions=lens.cumsum()-lens
    by=Counter()
    targets=set()
    for i,k in enumerate(gold):
        row,lim,op=map(int,k[:3])
        if not op:continue
        name=ops[op]
        if name=='tool.draw-find':by['searches']+=1
        for slot,x in zip(c['menu']['slots'][op],k[3:]):
            j=int(x)-n
            if j<0:continue
            kind=classes[typ[wire[positions[row]+j]]]
            if kind not in objects:continue
            if j<world[row]:
                by[kind]+=1
                targets.add(row)
            else:by['createdInPlan']+=1
    return dict(rows=len(lens),references=len(targets),counts=by,trace=expected)
if __name__=='__main__':
    schedules=read(out.parent/'lookup41/balanced45/schedule.json')['sources']
    schedules.update({'live50/'+k:v for k,v in read(out.parent/'response48/interactive.json').items()})
    report={}
    for key,entry in schedules.items():
        item=scan(base/key/'input4',entry['trace'])
        report[key]=item
        print(key,item['rows'],item['references'],dict(item['counts']))
    (out/'before.json').write_text(json.dumps(report,indent=2)+'\n')
