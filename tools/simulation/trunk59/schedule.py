"""Continue one training lineage. Replace individual traces and verify full menu coverage."""
from collections import Counter, defaultdict
from pathlib import Path
import json, sys, hashlib
import numpy as np

root=Path(__file__).resolve().parents[3]
runs=root/'runs'
base=root/'tests/lineage/simulation'
out=base/'trunk59'
work=Path(sys.argv[1])
dest=runs/'trunk59'/sys.argv[2]
dest.mkdir(exist_ok=False)
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda p:json.loads(p.read_bytes())
load=lambda p:list(map(json.loads,p.open()))
def save(p,data):
    if p.exists():assert p.read_bytes()==data,p
    else:p.write_bytes(data)
def dump(p,r):save(p,(json.dumps(r,indent=2)+'\n').encode())

prior=read(base/'relabel54/schedule.json')
reviews=read(base/'relabel57/review.json')
selected={k:r['selected'] for k,r in prior['ledger'].items()}
duplicates=read(work/'duplicates.json')
assert duplicates==read(work/'latest/duplicates.json')
skip=defaultdict(set)
for k,rr in reviews.items():
    skip[selected[k]].update(r['id'] for r in rr.values())
for r in duplicates:skip[r['source']].add(r['omit'])
changes={}
chunks=['trunk59/a/changed-'+str(i) for i in range(4)]+['trunk59/b/changed-0']
for k in chunks:
    for r in load(runs/k/'input4.jsonl'):
        key=r['key'],r['id']
        assert key not in changes
        changes[key]=r
        if r['origin']=='opening':
            assert not r['context']['history'] and r['context']['world']>2
            skip[selected[r['key']]].add(r['id'])
        elif r['origin']=='repairs':assert r['id'] in skip[selected[r['key']]]
        else:assert r['origin']=='omitted'
assert len(changes)==5368
for r in load(work/'latest/full.jsonl'):
    a=changes[r['key'],r['id']]
    assert a['plan']==r['plan'] and a['i']==r['i'] and a['bindings']==r['bindings']
# Move the duplicate's existing weight to its identical survivor.
weights={}
for k,r in prior['sources'].items():
    if 'weights' not in r:continue
    raw=(base/'lookup41/balanced45'/(Path(k).name+'.f32')).read_bytes()
    assert sha(raw)==r['weights']
    weights[k]=np.frombuffer(raw,dtype='<f4').copy()
updated=set()
for r in duplicates:
    k=r['source']
    if k not in weights:continue
    survivor=next(q for q in weights if any(a['id']==r['keep'] for a in load(runs/q/'input4.jsonl')))
    assert load(runs/survivor/'input4.jsonl')[r['first']]['id']==r['keep']
    weights[survivor][r['first']]+=weights[k][r['second']]
    updated.add(survivor)
ops=Counter()
sources={}
def include(k,scale=None):
    p=runs/k/'input4'
    cfg=read(p.with_suffix('.json'))
    assert cfg['trace']==sha(p.with_suffix('.jsonl').read_bytes())
    assert k not in sources
    with np.load(p.with_suffix('.npz')) as z:
        n=len(z['lens'])
        assert not z['dev'].any() and cfg['rows']==n
        gold=z['gold']
        if 'mask' in z:gold=gold[z['mask']>0]
        ops.update(cfg['menu']['ops'][i] or 'STOP' for i in gold[:,2])
    item=dict(rows=n,trace=cfg['trace'])
    if scale is not None:
        assert len(scale)==n
        raw=scale.tobytes()
        item['weights']=sha(raw)
        if k in updated or k.startswith('trunk59/'):
            item['weightFile']=Path(k).name+'.f32'
            save(out/item['weightFile'],raw)
    sources[k]=item

for k,receipt in prior['sources'].items():
    path=runs/k/'input4'
    assert sha(path.with_suffix('.jsonl').read_bytes())==receipt['trace']
    exchange=k==selected['exchanges-v1']
    if not exchange and not skip[k]:
        include(k,weights.get(k))
        continue
    if exchange:
        folder=work/'exchangea'
        rows=load(folder/'rows.jsonl')
        menu=read(folder/'menu.json')
        assert len(rows)==9822
        mask=np.array([not r['relabel'].get('reason') for r in rows])
        assert sum(r.get('corrected',False) for r in rows)==165
        assert sum(r.get('liveOpening',False) for r in rows)==25
        with np.load(folder/'batch.npz') as z:data=dict(z)
        with np.load(runs/'exchanges-v1/input4.npz') as z:
            if 'mask' in z:
                old=z['mask']
                cuts=np.r_[0,np.flatnonzero(np.diff(z['gold'][:,0]))+1,len(old)]
                parts=[]
                for i,r in enumerate(rows):
                    piece=old[cuts[i]:cuts[i+1]]
                    added=r['relabel'].get('added',0)
                    assert not added or np.all(piece>0)
                    parts.append(np.ones(len(piece)+added,dtype=old.dtype) if added else piece)
                data['mask']=np.concatenate(parts)
                assert len(data['mask'])==len(data['gold'])
    else:
        rows=load(path.with_suffix('.jsonl'))
        menu=read(path.with_suffix('.json'))['menu']
        mask=np.array([r['id'] not in skip[k] for r in rows])
        assert len(rows)-mask.sum()==len(skip[k]),k
        with np.load(path.with_suffix('.npz')) as z:data=dict(z)
    assert len(mask)==len(data['lens'])
    gold=data['gold']
    retain=mask[gold[:,0]]
    data['wire']=data['wire'][np.repeat(mask,data['lens'])]
    for key in ('dev','lens','memory'):
        if key in data:data[key]=data[key][mask]
    if 'mask' in data:data['mask']=data['mask'][retain]
    gold=gold[retain]
    gold[:,0]=np.cumsum(mask)[gold[:,0]]-1
    data['gold']=gold
    folder=dest/k.replace('/','-')
    folder.mkdir()
    np.savez_compressed(folder/'input4.npz',**data)
    lines=b''.join((json.dumps(r,separators=(',',':'))+'\n').encode() for i,r in enumerate(rows) if mask[i])
    save(folder/'input4.jsonl',lines)
    dump(folder/'input4.json',dict(menu=menu,input='input4',source=k,accepted=receipt['trace'],trace=sha(lines),rows=int(mask.sum())))
    include(str(folder.relative_to(runs)),weights[k][mask] if k in weights else None)
for k in chunks:include(k)
n=sum(v['rows'] for v in sources.values())
assert n==prior['rows']-90-7+4060,n
assert set(ops)==set(prior['operations'])
parents={}
for m in ('toolVSS','wireVSS'):
    archive=runs/'mass38'/(m+'-mass38-relabel54-731.zip')
    parents[m]=sha(archive.read_bytes())
    assert read(archive.with_suffix('.json'))['sha256']==parents[m]
summary=dict(stage='trunk59',parent='relabel54',parents=parents,sources=sources,rows=n,
    missing=prior['missing'],operations=ops,menu=prior['menu'],prior=sha((base/'relabel54/schedule.json').read_bytes()),
    corrections=203,recovered=4060,openers=1295,unconfirmed=7,duplicates=90)
print(n,len(sources),ops,flush=True)
dump(out/'schedule.json',summary)
