"""Read the world prefix of the actual packed training examples, excluding prior turns and new input."""
from pathlib import Path
import json, hashlib
from collections import Counter,defaultdict
import numpy as np
root=Path(__file__).resolve().parents[3]
out=root/'tests/lineage/simulation/reference51'
read=lambda path:json.loads(path.read_bytes())
live=read(out/'live.json')
types={int(k):v for k,v in live['types'].items()}
def seed(text):
    n=2166136261
    for b in text.encode():n=((n^b)*16777619)&0xffffffff
    return n or 1
for t in 'entity claim mention topic question clarify'.split():
    k='dialog.'+t
    assert types.setdefault(seed('v'+k),k)==k
buckets=defaultdict(list)
for k,t in types.items():
    assert k==seed('v'+t)
    buckets[1+seed(json.dumps(['type',t],separators=(',',':')))%16383].append(t)
def decode(path,src):
    raw=path.with_suffix('.jsonl').read_bytes()
    assert hashlib.sha256(raw).hexdigest()==src['trace']
    meta=read(path.with_suffix('.json'))
    assert meta['menu']['bins']==16384
    with np.load(path.with_suffix('.npz')) as z:
        lens,wire,sizes,gold,memory=[z[k] for k in ['lens','wire','sizes','gold','memory']]
        begin=sizes.cumsum()-sizes
        if 'atoms' in z:
            a=z['atoms'][begin]
            names=[types.get(int(n)) if r==live['role'] else None for r,n in a.tolist()]
        else:
            names=[buckets[n][0] if len(buckets[n])==1 else None for n in z['terms'][begin]]
    assert len(memory)==src['rows']
    cuts=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    prior=()
    doc=None
    for i,(line,j,n) in enumerate(zip(raw.splitlines(),lens.cumsum()-lens,memory,strict=True)):
        row=json.loads(line)
        ctx=row.get('context',row)
        assert ctx['world']==n and ctx['condition']=='input4'
        world=[names[x] for x in wire[j:j+n]]
        assert world[0]=='draw.revision' and 'draw.history' in world and None not in world,(path,i,world)
        ops=[meta['menu']['ops'][x] for x in gold[cuts[i]:cuts[i+1]-1,2]]
        linked=prior if ((row.get('previous',0)>0 and row['previous']==doc) or
                        (row.get('before') and (row.get('doc',row.get('parent')),row['before'])==doc)) else []
        yield Counter(world),ctx,linked,ops
        prior=ops
        if 'previous' in row:doc=(row['previous'] or int(ctx['turns']==['assistant']))+1
        else:doc=(row.get('doc',row.get('parent')),row['after'])
class Stat:
    def __init__(self):
        self.n=0
        self.hits=Counter()
        self.count=Counter()
        self.ordered=Counter()
    def add(self,c):
        self.n+=1
        self.hits.update(c.keys())
        self.count.update(c)
        self.ordered[tuple(sorted(c.items()))]+=1
    def record(self,k):
        expected=Counter(live['probes'][k]['world'])
        return dict(rows=self.n,hits=self.hits,wires=self.count,exactCounts=self.ordered[tuple(sorted(expected.items()))],
                    liveOnly=sorted(set(expected)-set(self.hits)) if self.n else None,
                    trainingOnly=sorted(set(self.hits)-set(expected)) if self.n else None)
schedules={'balanced45':read(out.parent/'lookup41/balanced45/schedule.json')['sources']}
for stage in ('mixed51','named51'):schedules[stage]=read(out/(stage+'.json'))['sources']
stats={k:defaultdict(Stat) for k in schedules}
fresh={k:defaultdict(Counter) for k in schedules}
ledger={}
for key in dict.fromkeys(k for s in schedules.values() for k in s):
    use=[s for s,data in schedules.items() if key in data]
    src=schedules[use[0]][key]
    assert all(schedules[s][key]['trace']==src['trace'] for s in use)
    counts=Counter()
    for c,ctx,last,ops in decode(root/'runs'/key/'input4',src):
        groups=[]
        if not ctx['history'] and set(c)<={'draw.revision','draw.history','draw.layout'}:
            groups.append('empty')
            for s in use:fresh[s]['layout' if c['draw.layout'] else 'noLayout'][ops[0] if ops else 'STOP']+=1
        if c['draw.node']:groups.append('nodes')
        if c['draw.focus']:groups.append('selection')
        if c['profile.question']>c['profile.answer']:groups.append('question')
        if 'tool.profile-close' in last and c['profile.answer']:groups.append('answer')
        if last and last[-1]=='tool.draw-find':groups.append('lookup')
        if last and last[-1]=='tool.draw-undo':groups.append('undo')
        if any(x in last for x in ('tool.draw-'+op for op in ('set','at','move','shift','scale','rename','stretch','dimensions'))):groups.append('edit')
        counts['rows']+=1
        counts['withPriorUser']+=int('user' in ctx['turns'])
        counts['linkedPrevious']+=bool(last)
        counts.update(groups)
        for s in use:
            for g in groups:stats[s][g].add(c)
    ledger[key]=dict(trace=src['trace'],counts=counts)
result={'sources':ledger,'entry':fresh,'panels':{}}
for s,groups in stats.items():
    result['panels'][s]={k:groups[k].record(k) for k in live['probes']}
    print(s,{k:(p['rows'],p['hits'].get('draw.layout',0),p['exactCounts']) for k,p in result['panels'][s].items()})
(out/'worlds.json').write_text(json.dumps(result,indent=2)+'\n')
