"""Rebuild five existing batches in their original order with verified, current first-turn encodings."""
from collections import Counter,defaultdict
from pathlib import Path
import gzip,hashlib,json,sys
import numpy as np
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'contrasts74'))
from schedule import digest,read,save,dump,verify,logs,runs,data

def load(name):
    loc=runs/name
    meta=read(loc/'input4.json')
    assert digest(loc/'input4.jsonl')==meta['trace']
    trace=list(map(json.loads,(loc/'input4.jsonl').open()))
    with np.load(loc/'input4.npz') as z:a=dict(z)
    assert len(a['lens'])==len(trace)==meta['rows'] and not np.any(a['dev'])
    return a,meta,trace

def cuts(a):
    return np.r_[0,a['lens'].cumsum()],np.r_[0,np.flatnonzero(np.diff(a['gold'][:,0]))+1,len(a['gold'])]

def rebuild(name,entry,replacements,update):
    old,meta,rows=load(name)
    other,marker,latest=update
    assert entry['trace']==meta['trace']
    assert meta['menu']['dataset']==marker['menu']['dataset']
    assert set(old)==set(other)
    pack={}
    for k in ('types','sizes','terms','vectors','edges','atoms'):
        pack[k]=np.concatenate((old[k],other[k]))
    pack['offset']=np.r_[old['offset'],len(old['edges'])+other['offset'][1:]]
    assert pack['offset'][-1]==len(pack['edges']) and len(pack['offset'])==len(pack['types'])+1
    assert sum(pack['sizes'])==len(pack['terms'])==len(pack['atoms'])
    for k in ('dev','lens','memory','gold'):pack[k]=old[k].copy()
    starts,steps=cuts(old)
    nc,ns=cuts(other)
    wires=[]
    for original,row in enumerate(rows):
        sl=slice(starts[original],starts[original+1])
        if original not in replacements:
            wires.append(old['wire'][sl])
            continue
        updated=replacements[original]
        new=latest[updated]
        assert row['id']==new['id']
        assert old['memory'][original]==other['memory'][updated]==3
        part=slice(steps[original],steps[original+1])
        values=other['gold'][ns[updated]:ns[updated+1]]
        assert np.array_equal(old['gold'][part,2],values[:,2])
        pack['gold'][part,1:]=values[:,1:]
        pack['lens'][original]=other['lens'][updated]
        wires.append(other['wire'][nc[updated]:nc[updated+1]]+len(old['types']))
        rows[original]={**row,**new,'replaced':{'source':name,'row':original,'orderedIndex':updated}}
    pack['wire']=np.concatenate(wires)
    assert set(pack)==set(old) and np.array_equal(pack['gold'][:,(0,2)],old['gold'][:,(0,2)])
    assert len(pack['wire'])==sum(pack['lens']) and pack['wire'].max()<len(pack['types'])
    dest='openings86/paired/'+name.replace('/','-')
    path=runs/dest
    save(path/'input4.jsonl',b''.join((json.dumps(t,ensure_ascii=False,separators=(',',':'))+'\n').encode() for t in rows))
    target=path/'input4.npz'
    if not target.exists():np.savez_compressed(target,**pack)
    with np.load(target) as z:
        for k,arr in pack.items():assert np.array_equal(arr,z[k])
    trace=digest(path/'input4.jsonl')
    dump(path/'input4.json',dict(meta,source=name,trace=trace,prior=entry['trace'],replacements=len(replacements)))
    return dest,dict(entry,original=name,trace=trace,packed=digest(target),replacements=len(replacements))

def matched():
    source=logs/'order74/schedule.json'
    previous=read(source)
    out={**previous,'stage':'opening86','sources':{},'refreshed':{},'control':digest(source)}
    groups=defaultdict(dict)
    body=gzip.decompress((data/'openings86/replay.jsonl.gz').read_bytes())
    assert hashlib.sha256(body).hexdigest()==read(data/'openings86/replay.json')['raw']
    rows=[r for r in map(json.loads,body.splitlines()) if r.get('replaces')]
    update=load('mass38/openings86-earlier')
    for i,r in enumerate(rows):
        source_index=r['replaces']
        group=groups[source_index['source']]
        assert source_index['index'] not in group and update[2][i]['id']==r['id']
        group[source_index['index']]=i
    for k,entry in previous['sources'].items():
        if k not in groups:
            out['sources'][k]=entry
            continue
        dest,item=rebuild(k,entry,groups[k],update)
        out['sources'][dest]=item
        out['refreshed'][dest]=item
        print(dest,item['rows'],item['replacements'],flush=True)
    assert len(out['refreshed'])==5 and sum(i['replacements'] for i in out['refreshed'].values())==1087
    out['dataReplayed']=previous['refreshed']
    out['orderedOpening']=digest(logs/'openings86/comparison.json')
    verify(out)
if __name__=='__main__':matched()
