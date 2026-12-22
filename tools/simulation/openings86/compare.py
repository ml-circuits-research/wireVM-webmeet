"""Compare all wires before the first decision and every supervised pointer, independent of pack dictionaries."""
import json,gzip,hashlib
from collections import Counter,defaultdict
from pathlib import Path
import sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'contrasts74'))
from schedule import read,save,dump,data,logs,runs,digest

def key(a):
    return (a.shape,hashlib.sha256(a.astype('<i8',copy=False).tobytes()).digest())
def features(name):
    p=runs/name
    with np.load(p/'input4.npz') as d:
        wire,types,lens,sizes,gold,off,edges,terms,atoms,vectors,mem=(d[k] for k in
            ('wire','types','lens','sizes','gold','offset','edges','terms','atoms','vectors','memory'))
    rows=list(map(json.loads,(p/'input4.jsonl').open()))
    assert len(lens)==len(rows)
    offsets=np.r_[0,np.cumsum(sizes)]
    cuts=np.r_[0,np.flatnonzero(np.diff(gold[:,0]))+1,len(gold)]
    starts=np.r_[0,lens.cumsum()]
    table={}
    def sig(idx):
        if idx not in table:
            a,b=offsets[idx:idx+2]
            table[idx]=(int(types[idx]),key(terms[a:b]),key(atoms[a:b]),key(vectors[idx]),key(edges[off[idx]:off[idx+1]]))
        return table[idx]
    def lookup(i):
        a,b=cuts[i:i+2]
        before=gold[a,1]+1
        ids=wire[starts[i]:starts[i+1]]
        return rows[i]['id'],mem[i],[sig(j) for j in ids[:before]],[sig(j) for j in ids],key(gold[a:b,1:])
    return lookup

def compare():
    earlier='mass38/openings86-earlier'
    new=features(earlier)
    old=read(logs/'order74/schedule.json')
    source=data/'openings86/replay.jsonl.gz'
    assert hashlib.sha256(gzip.decompress(source.read_bytes())).hexdigest()==read(source.with_name('replay.json'))['raw']
    examples=[r for r in map(json.loads,gzip.open(source)) if r.get('replaces')]
    groups=defaultdict(list)
    for i,r in enumerate(examples):groups[r['replaces']['source']].append((i,r))
    results=defaultdict(Counter)
    raw=[]
    for name,items in groups.items():
        assert digest(runs/name/'input4.jsonl')==old['sources'][name]['trace']
        lookup=features(name)
        for i,r in items:
            uid,size,initial,whole,labels=lookup(r['replaces']['index'])
            nid,nsize,ni,nw,nl=new(i)
            assert uid==nid==r['id']
            changes=dict(syntax=r['changedSyntax'],world=bool(size!=nsize or initial[:size]!=ni[:nsize]),
                prefix=initial!=ni,positionsAndTargets=labels!=nl,fullTrace=whole!=nw,
                lengths=len(initial)!=len(ni),vectors=[x[3] for x in initial]!=[x[3] for x in ni],
                links=[x[4] for x in initial]!=[x[4] for x in ni])
            raw.append(dict(id=uid,source=name,category=r['category'],**changes))
            results[r['category']].update(total=1,**changes)
    assert len(raw)==1087
    out=logs/'openings86'
    body=b''.join((json.dumps(t,separators=(',',':'))+'\n').encode() for t in raw)
    save(out/'pairs.jsonl.gz',gzip.compress(body,mtime=0))
    dump(out/'comparison.json',dict(replayed=digest(runs/earlier/'input4.npz'),original=digest(logs/'order74/schedule.json'),
        pairs=hashlib.sha256(body).hexdigest(),differences=results))
    print(dict(results))
if __name__=='__main__':compare()
