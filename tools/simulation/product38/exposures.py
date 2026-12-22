"""Count typed patterns and adjacent identities directly in packed training schedules."""
from inventory import *
import numpy as np
from itertools import chain
packs={'exchange':'exchanges-v1/input4','order32':'order32/scene/input1','balancedExtra':'balanced34/scene/input1',
       'stories35':'stories35/scene/input4','fixedWorldPilot':'variants37/scene/input4'}
evaluation=('short300','stories84')
fields=[*packs,*evaluation]
classes=load(out.parent/'coverage/classes.json')['classes']
registered=catalog()
patternsByKey={(t['op'],tuple(t['slots'].values())):t for t in registered}
byName={op['op']:op for op in menu['operations']}
def pattern(op,args):
    types=tuple(args[s['key']][0] for s in byName[op]['slots'])
    p=patternsByKey[op,types]
    return p,[(k,args[k][1]) for k in p['refs']]
def signature(a,b=None):
    mapping={}
    groups=[]
    for part,x in [('a',a),('b',b)]:
        if not x:continue
        for k,v in x[1]:
            mapping.setdefault(v,len(mapping))
            groups.append(part+'.'+k+'='+str(mapping[v]))
    return a[0]['key'],b[0]['key'] if b else '-',','.join(groups) or '-'
def packed(name,source,inputs):
    path=root/'runs'/source
    config=load(path.with_suffix('.json'))
    assert config['trace']==sha(path.with_suffix('.jsonl').read_bytes())
    header=config['menu']
    assert header['ops']==[None]+[x['op'] for x in menu['operations'][1:]]
    assert header['constants']==len(menu['constants'])
    n=header['constants']
    with np.load(path.with_suffix('.npz')) as z:
        lens,types,wire,gold=[z[k] for k in ('lens','types','wire','gold')]
        assert not z['dev'].any()
        mask=z['mask'] if 'mask' in z.files else np.ones(len(gold))
    assert len(mask)==len(gold)
    first=1804 if name=='balancedExtra' else 0
    inputs[name]=dict(source=source,trace=config['trace'],excludedPrefix=first,rows=len(lens)-first)
    boundaries=np.r_[0,lens.cumsum()]
    offsets=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    assert len(offsets)==len(lens)+1
    for t in range(first,len(lens)):
        local=types[wire[boundaries[t]:boundaries[t+1]]]
        start,end=offsets[t:t+2]
        assert gold[end-1,2]==0
        parts=[]
        for j in range(start,end-1):
            turn,limit,op,*values=gold[j]
            assert turn==t and op>0
            label=header['ops'][op]
            args={}
            for s,v in zip(header['slots'][op],values):
                assert 0<=v<n+limit
                cls=menu['constants'][v]['type'] if v<n else classes[local[v-n]]
                args[s]=cls,int(v)
            parts.append((pattern(label,args),bool(mask[j])))
        yield parts

def panels(inputs):
    cases=root.parent/'nlu-demo/benchmarks/webmeet/cases/context'
    def read(path):
        file=cases/path
        inputs[path]=sha(file.read_bytes())
        return list(map(json.loads,file.read_bytes().splitlines()))
    for r in read('clutter/requests.jsonl'):
        calls=[]
        for e in r['expected']:
            kind=e['op']
            typ={'connect':'arrow','colour':'set','shape':'set','grow':'scale','shrink':'scale','rename':'rename'}[kind]
            op='tool.draw-'+typ
            args={}
            for field in byName[op]['slots']:
                k=field['key']
                if 'draw.node' in field['types']:
                    args[k]=('draw.node',r['labels'].index(e['value' if k=='to' else 'target']))
                else:
                    assert 'vm.value' in field['types']
                    args[k]=('vm.value',None)
            calls.append((pattern(op,args),True))
        yield 'short300',calls
    scenes={t['id']:t for t in read('stories35/proof.jsonl')}
    for story in read('stories35/goals.jsonl'):
        for turn in story['turns']:
            state=scenes[turn['id']]
            kinds={o['id']:'draw.'+o['kind'] for when in ('before','after') for o in state[when]['scene']['objects']}
            calls=[]
            for c in turn['calls']:
                args={k:(kinds.get(v,'vm.value'),v) for k,v in c['args'].items()}
                calls.append((pattern(c['type'],args),True))
            yield 'stories84',calls

def main():
    rows=list(plan_stream(registered))
    keys={(a,b,i) for a,b,i,_,_ in rows}
    assert len(keys)==len(rows)
    hit=defaultdict(Counter)
    complete=defaultdict(Counter)
    masked=defaultdict(Counter)
    inputs={}
    counts=Counter()
    def observe(name,calls):
        counts[name]+=1
        for j,(entry,active) in enumerate(calls):
            for length in (1,2):
                if length==2 and not j:continue
                sig=signature(entry) if length==1 else signature(calls[j-1][0],entry)
                assert sig in keys
                if not active or (length==2 and not calls[j-1][1]):
                    masked[sig][name]+=1
                    continue
                hit[sig][name]+=1
                if length==len(calls):complete[sig][name]+=1
    for name,source in packs.items():
        for q in packed(name,source,inputs):observe(name,q)
    for name,q in panels(inputs):observe(name,q)
    assert counts['short300']==300 and counts['stories84']==84
    for name in packs:assert counts[name]==inputs[name]['rows']
    totals=defaultdict(Counter)
    def records():
        for a,b,i,r,s in rows:
            key=a,b,i
            stage='single' if b=='-' else 'pair'
            seen=sum(hit[key][n] for n in list(packs)[:-1])
            k='observed' if seen else 'unseen'
            totals[stage][s+'.'+k]+=1
            for t in fields:
                totals[stage][t+'.seen']+=int(bool(hit[key][t]))
                totals[stage][t+'.whole']+=int(bool(complete[key][t]))
            yield [a,b,i,r,s,seen]+[c[key][n] for c in [hit,complete,masked] for n in fields]
    table('exposures.tsv.gz',['first','second','identity','reuse','status','seenInOlderTraces']+
        [name+'.'+metric for metric in ['hits','whole','masked'] for name in fields],records())
    summary=dict(inputs=inputs,turns=counts,patterns=totals)
    save(out/'exposures.json',(json.dumps(summary,indent=2)+'\n').encode())
    print(dict(totals))
if __name__=='__main__':main()
