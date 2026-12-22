"""Count the actual supervised rows and their exchange channels, with no inference."""
from collections import Counter
from itertools import groupby
import json
import numpy as np
from prepare import base,read,lineage,save,sha

out=lineage/'balanced45'
plan=read(out/'schedule.json')
def summarize(c):
    return dict(rows=sum(c.values()),category=dict(sorted(c.items())))
def kind(t):
    return ('both' if 'assistant' in t else 'user') if 'user' in t else ('assistant' if 'assistant' in t else 'empty')
hist=Counter()
lengths=Counter()
by_source={}
first=Counter()
worlds=Counter()
story=Counter()
opener=Counter()
ops_shapes=Counter()
cases=base.parents[1]/'nlu-demo/benchmarks/webmeet/cases/context/stories35/goals.jsonl'
audit=Counter(tuple(c['type'] for c in r['turns'][0]['calls']) for r in map(json.loads,cases.read_bytes().splitlines()))
for name,s in plan['sources'].items():
    prefix=base/name/'input4'
    spec=read(prefix.with_suffix('.json'))
    trace=prefix.with_suffix('.jsonl').read_bytes()
    assert spec['trace']==s['trace']==sha(trace)
    rows=list(map(json.loads,trace.splitlines()))
    assert len(rows)==s['rows']
    with np.load(prefix.with_suffix('.npz')) as z:
        gold=z['gold']
        mask=z['mask']>0 if 'mask' in z.files else np.ones(len(gold),bool)
    ops=spec['menu']['ops']
    counted=Counter()
    for i,g in groupby(range(len(gold)),lambda i:int(gold[i,0])):
        row=rows[i]
        ctx=row.get('context',row)
        assert ctx['condition']=='input4'
        t=ctx['turns']
        category=kind(t)
        counted[category]+=1
        lengths[len(t)]+=1
        indexes=list(g)
        if not all(mask[j] for j in indexes):
            first['partlyMasked']+=1
            continue
        actions=tuple(ops[int(gold[j,2])] for j in indexes if int(gold[j,2]))
        if not actions:continue
        if not t:
            first[actions[0]]+=1
            worlds[ctx["world"],actions[0]]+=1
            ops_shapes[actions]+=1
        if actions[0]=='tool.profile-ask':
            opener[(category,str(ctx['world']),name)]+=1
        if 'tool.draw-node' in actions and 'tool.draw-arrow' in actions:
            story[(category,len(actions))]+=1
    assert sum(counted.values())==len(rows)
    hist.update(counted)
    by_source[name]=dict(trace=s['trace'],**summarize(counted))
assert sum(hist.values())==plan['rows']
result=dict(total=summarize(hist),priorSpeakerMarkers=dict(sorted(lengths.items())),firstActionNoHistory=first,
    askFirst=[dict(history=k[0],world=int(k[1]),source=k[2],n=v) for k,v in sorted(opener.items())],
    nodeAndArrow=[dict(history=k[0],calls=k[1],n=v) for k,v in sorted(story.items())],
    storyInput=sha(cases.read_bytes()),storyFirstActionSequences=[dict(ops=k,stories=v,trainingWithoutHistory=ops_shapes[k]) for k,v in audit.items()],
    sources=by_source)
save(out/'context.json',(json.dumps(result,indent=2)+'\n').encode())
by_world={str(n):{k:v for (w,k),v in sorted(worlds.items()) if n==w} for n in sorted(set(w for w,k in worlds))}
save(out/'worlds.json',(json.dumps(by_world,indent=2)+'\n').encode())
print(by_world.get('2'),by_world.get('3'))
print(result['total'],result['priorSpeakerMarkers'],result['askFirst'][:12],result['nodeAndArrow'][:20],[(len(k),v,ops_shapes[k]) for k,v in audit.items()])
