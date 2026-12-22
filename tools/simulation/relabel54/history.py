"""Check turn boundaries, actual speaker and syntax wire types in the fitted input prefixes."""
from scan import base,out,read,sha,np,json,Counter
def seed(s):
    n=2166136261
    for b in s.encode():n=((n^b)*16777619)&0xffffffff
    return n or 1
def pair(role,value):
    return 1+seed(json.dumps([role,value],separators=(',',':')))%16383
types={pair('type',t):t for t in ['channel.turn','syntax.clause','syntax.relation','syntax.nominal','syntax.coordination']}
assert len(types)==5
speakers={pair('value',s):s for s in ('user','assistant')}
schedule=read(out/'schedule.json')
report={}
total=Counter()
for key,info in schedule['sources'].items():
    p=base/key/'input4'
    lines=p.with_suffix('.jsonl').read_bytes()
    assert sha(lines)==info['trace']
    count=Counter()
    with np.load(p.with_suffix('.npz')) as z:
        wire,lens,terms,sizes,gold,memory=[z[k] for k in ('wire','lens','terms','sizes','gold','memory')]
    starts=sizes.cumsum()-sizes
    kinds=terms[starts]
    limits=gold[np.r_[True,np.diff(gold[:,0])!=0],1]
    for line,j,n,k in zip(lines.splitlines(),lens.cumsum()-lens,memory,limits,strict=True):
        r=json.loads(line)
        ctx=r.get('context',r)
        assert ctx['condition']=='input4' and ctx['world']==n
        local=wire[j+n:j+k]
        turns=np.flatnonzero(kinds[local]==pair('type','channel.turn'))
        expected=[*ctx['turns'],'user']
        assert len(turns)==len(expected),(key,r.get('id'),ctx,turns)
        assert turns[-1]-turns[0]==ctx['history']
        for ix,(a,b) in enumerate(zip(turns,turns[1:])):
            sender=speakers[terms[starts[local[a]]+4]]
            assert sender==expected[ix]
            assert b>a+1
            for index in local[a+1:b]:
                typ=types[kinds[index]]
                assert typ.startswith('syntax.')
                if sender=='assistant':count[typ]+=1
            count[sender+'Turns']+=1
        assert speakers[terms[starts[local[turns[-1]]]+4]]=='user'
        count['rows']+=1
        count['withReply']+=int('assistant' in ctx['turns'])
        count['bothSides']+=int(set(ctx['turns'])=={'assistant','user'})
    report[key]=count
    total.update(count)
assert total['rows']==schedule['rows']
print(total)
(out/'history.json').write_text(json.dumps(dict(total=total,bySource=report),indent=2)+'\n')
