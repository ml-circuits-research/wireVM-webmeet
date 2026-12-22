"""Count actual decisions after closing a question in both fitted schedules."""
import collections,hashlib,json
from pathlib import Path
import numpy as np
from prepare import base,read,lineage,save,sha

menu=read(lineage.parent/'product38/menu.json')
ops=[r['op'] for r in menu['operations']]
constants=[r['id'] for r in menu['constants']]
close=ops.index('tool.profile-close')
slot=[s['key'] for s in menu['operations'][close]['slots']].index('status')+3
scoring={'tool.profile-infer','tool.profile-observe'}
prior=read(lineage/'schedule.json')['sources']
current=read(lineage/'balanced45/schedule.json')['sources']
sources={}
totals=collections.Counter()
words=collections.defaultdict(set)
direct=collections.defaultdict(set)
detour=collections.defaultdict(set)
for name,s in current.items():
    prefix=base/name/'input4'
    spec=read(prefix.with_suffix('.json'))
    assert spec['menu']['ops'][1:]==ops[1:]
    assert spec['trace']==s['trace']
    with np.load(prefix.with_suffix('.npz')) as z:
        gold=z['gold']
        ids=np.where(gold[:,2]==close)[0]
        if not len(ids):continue
        mask=z['mask']>0 if 'mask' in z.files else np.ones(len(gold),bool)
    assert name in prior and prior[name]['trace']==s['trace']
    trace=prefix.with_suffix('.jsonl').read_bytes()
    assert sha(trace)==spec['trace']
    rows=list(map(json.loads,trace.splitlines()))
    count=collections.Counter()
    for i in ids:
        assert i+1<len(gold) and gold[i,0]==gold[i+1,0]
        if not(mask[i] and mask[i+1]):
            count['masked']+=1
            continue
        status=constants[int(gold[i,slot])]
        assert status.startswith('status.')
        op=ops[gold[i+1,2]]
        key=status+'.then.'+op
        count[key]+=1
        j=i+1
        while j<len(gold) and gold[j,0]==gold[i,0] and ops[gold[j,2]]!='tool.profile-close':j+=1
        scored=any(ops[gold[t,2]] in scoring for t in range(i+1,j) if mask[t])
        outcome=status+('.score' if scored else '.no-score')
        count[outcome]+=1
        msg=rows[int(gold[i,0])].get('message')
        if msg:
            words[outcome].add(msg)
            if name=='interrupted39':detour[outcome].add(msg)
            if name.startswith('conversationPlans38/'):direct[outcome].add(msg)
        else:count['without-message-hash']+=1
    sources[name]=dict(trace=spec['trace'],closures=len(ids),counts=count)
    totals.update(count)
result=dict(sources=sources,counts=totals,uniqueWithMessageHash={k:len(v) for k,v in words.items()},
            overlapOfDirectAndInterrupted={k:dict(direct=len(direct[k]),interrupted=len(detour[k]),shared=len(direct[k]&detour[k])) for k in sorted(words)})
save(lineage/'balanced45/no-score.json',(json.dumps(result,indent=2)+'\n').encode())
print(totals,result['overlapOfDirectAndInterrupted'])
