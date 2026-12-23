"""Bind the immutable input4 graph and the historical SOP record by train identity."""
from collections import defaultdict
from hashlib import sha256
import struct

from inventory import (np,root,runs,here,encode,sha,token,read,digest,gzip,json,catalogue,pack,
                       subpath,source_rows,source_case,initial,continued,plan_location,menu_hash,schedules)
from prepare import current_keys,columns
from quantity100.patch import boundaries
from exchanges import source as exchange_key,ancestors
from order106.program import field,kind

selection='f2c68c0f3fbdf23c15eb593ff399987f975090db4b78857dd0c8c666ccaf800e'
directory=runs/'restore156/a'
turnType=kind('channel.turn')
indexRole=field('channel.turn','index','atom')
role=kind('input')
speaker=kind('user')

def manifest():
    f=directory/'inventory.json'
    assert digest(f)==selection
    m=read(f)
    assert m['initial']==initial and m['continued']==continued
    assert m['menu']==menu_hash and m['control']==schedules['paths100']
    for name,h in m['methods'].items():assert digest(here/name)==h
    return m

def selected(key,entry):
    file=directory/key/'inventory.jsonl.gz'
    assert digest(file)==entry['inventory']
    with gzip.open(file)as stream:
        rows=list(map(json.loads,stream))
    assert entry['counts']['all']['rows']==len(rows)
    assert all(r['key']==key for r in rows)
    return rows

def source_lines(rows,ledger):
    needed=defaultdict(set)
    for r in rows:
        path,loc=r['source'][:2]
        needed[path].add(loc)
    found={}
    for name,wanted in needed.items():
        path=subpath(root.parent,name)
        assert digest(path)==ledger['sources'][name]
        for j,raw in source_rows(path,wanted):
            found[(name,j)]=raw
    assert len(found)==sum(map(len,needed.values()))
    return found

def symbols(data):
    # Same typed key as rounds131/exposure. The extra final hash authenticates
    # every published wire, every edge, and all preceding decision markers.
    types,sizes,offset,links=(data[k]for k in ('types','sizes','offset','edges'))
    assert len(types)==len(sizes)==len(offset)-1
    pos=np.r_[0,sizes.cumsum()]
    atoms,terms=data['atoms'],data['terms']
    assert pos[-1]==len(atoms)==len(terms)
    assert offset[0]==0 and offset[-1]==len(links)
    assert not len(links) or (links.min()>=0 and links.max()<2**32)
    table=np.column_stack((atoms,terms)).astype('<u4',copy=False)
    links=links.astype('<u4',copy=False)
    used=np.flatnonzero(np.bincount(data['wire']))
    hashes=np.empty(len(types),dtype='V32')
    for i in used:
        a,b=offset[i:i+2]
        h=sha256(struct.pack('<III',types[i],sizes[i],b-a))
        h.update(table[pos[i]:pos[i+1]].tobytes())
        h.update(links[a:b].tobytes())
        hashes[i]=h.digest()
    return hashes,pos

def fingerprint(codes,signatures,n,world):
    h=sha256(struct.pack('<II',int(world),int(n)))
    h.update(signatures[codes[:n]].tobytes())
    return h.hexdigest()

def decode(r,source,trace,anchor):
    assert sha(source)==r['line'] and sha(trace)==r['trace']
    pick,step=r['source'][2:] or (0,0)
    case,turn=source_case(source,[pick,step])
    container=json.loads(trace)
    prior=(case.get('turns')or [])[:step] if isinstance(case.get('turns'),list) else []
    history=turn.get('history',prior)
    q={name:turn[name]for name in ['id','say','text','syntax','scene','focus','pending','initial_world',
        'after','afterFocus','afterPending','reply','replySyntax','initialSOP','afterSOP','calls','steps','open']
        if name in turn}
    q['history']=history
    q['setup']={k:case[k]for k in ('axisFirst','initial','bankOrder','seed','origin') if k in case}
    for k in ('openingAxis','initialQuestion'):
        if k in turn:q['setup'][k]=turn[k]
    ctx=container.get('context',container)
    plan,program=plan_location(container)
    if program is None and isinstance(turn.get('calls'),list):program=turn['calls']
    if program is not None:
        assert r['labels']==token(program)==r['planDigest']
    q['program']=program
    q['markers']={n:container[n] for n in ['corrected','liveOpening','replaced','output','body','replySyntax',
                                           'plan','key','origin','axis','id'] if n in container}
    q['context']={k:ctx[k] for k in ('history','turns','world','condition')}
    return dict(entry=r,turn=q,**anchor)

def messages(key,entry,rows,ledger):
    if not rows:return
    chosen={r['i']:r for r in rows}
    args=(*columns,'offset','edges','types','memory','gold','mask')
    menu,data,proof=pack(key,catalogue()[1][key],args)
    assert all(v==entry[k] for k,v in proof.items())
    starts,steps=boundaries(data)
    identities,pos=symbols(data)
    wanted=source_lines(rows,ledger)
    recover=ancestors(ledger) if key==exchange_key else None
    keys={i:k for i,k in enumerate(current_keys(data,menu['constants'])) if i in chosen}
    tokenIndex={kind(str(i)):i for i in range(menu['positions']+1)}
    assert len(tokenIndex)==menu['positions']+1
    userIndex={}
    atoms=data['atoms']
    for i in np.flatnonzero(atoms[pos[:-1],1]==turnType):
        chunks=atoms[pos[i]:pos[i+1]]
        if chunks[1,1]!=role or chunks[3,1]!=speaker:continue
        value=[v for k,v in chunks[3::2]if k==indexRole]
        if len(value)==1 and value[0] in tokenIndex:userIndex[int(i)]=tokenIndex[value[0]]
    with (runs/key/'input4.jsonl').open('rb') as stream:
        for i,line in enumerate(stream):
            if i not in chosen:continue
            r=chosen[i]
            start=int(starts[i])
            world=int(data['memory'][i])
            length=int(data['lens'][i])
            codes=data['wire'][start:start+length]
            y=data['gold'][steps[i]:steps[i+1]]
            assert sha(y.tobytes('C'))==r['gold']
            first=int(y[0,1]);last=int(y[-1,1])
            assert world<=first<=last==len(codes)-1
            assert len(keys[i])==r['n']
            user=[(j,userIndex[int(code)])for j,code in enumerate(codes[:first]) if int(code) in userIndex]
            assert user,(key,i,'missing channel.turn')
            anchor=dict(keys=keys[i],visitor=user[-1],targets=y[:,1:].tolist(),
                prefix=fingerprint(codes,identities,first,world),
                final=fingerprint(codes,identities,last,world))
            payload=decode(r,wanted[tuple(r['source'][:2])],line,anchor)
            if recover:
                item=payload['exchange']=recover(r)
                assert item['turn']['syntax']==payload['turn']['syntax']
                assert item['turn']['context']==payload['turn']['context']
                payload['turn']['history']=[]
            yield payload
