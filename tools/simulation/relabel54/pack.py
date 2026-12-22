"""Reproduce all affected pack formats. Omitted requests never enter a supervised batch."""
import os,sys,subprocess,json,gzip
from collections import Counter
from pathlib import Path
import numpy as np
from scan import base,root,read,sha,out
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from fit import pack,read as header,rehearsal_data
variant=os.environ.setdefault('RELABEL54','1')
os.environ['WEBMEET_ACK']='1'
before=read(out/'before.json')
def corpus(key):
    if key=='exchanges-v1':
        controls=list(rehearsal_data())
        ids=np.arange(len(controls))%54
        np.random.default_rng(731).shuffle(ids)
        assert ids.tolist()==read(out.parent/'detour/question-order.json')
        return ([dict(visitor=i) for i in range(331)]+[dict(interruptionGroup=i) for i in range(229)]
           +controls+[dict(row,question=int(k),withQuestion=True) for row,k in zip(controls,ids,strict=True)])
    if key=='conversationPlans38/flows':
        src=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/conversationPlans38/flows/records.jsonl.gz'
        assert sha(src.read_bytes())==read(base/key/'input4.json')['accepted']
        wanted={json.loads(line)['id'] for line in (base/key/'input4.jsonl').open()}
        with gzip.open(src) as stream:
            groups=[d for d in map(json.loads,stream) if d['accepted']]
        for d in groups:d['trainTurns']=[i for i in range(len(d['turns'])) if d['id']+'#'+str(i) in wanted]
        return [d for d in groups if d['trainTurns']]
    name='stories35' if key=='stories35/scene' else Path(key).name
    src=base/name/'scene.jsonl'
    assert sha(src.read_bytes())==read(base/key/'input4.json')['accepted']
    wanted={json.loads(line)['id'] for line in (base/key/'input4.jsonl').open()}
    return [d for d in map(json.loads,src.open()) if d['id'] in wanted]
def repack(key,folder):
    folder.mkdir(parents=True,exist_ok=True)
    prefix=folder/'input4'
    if prefix.with_suffix('.json').exists():return
    path=folder/('intermediate-'+str(len(list(folder.glob('intermediate*'))))+'.jsonl')
    if key=='exchanges-v1':command=[here.parent/'encode.mjs','wireVSS','frozen','interleaved','','input4',path]
    elif key=='conversationPlans38/flows':command=[here.parent/'conversationPlans38/encode.mjs',path]
    else:command=[here.parent/'fit31/encode.mjs','input4',path,'joint']
    groups=corpus(key)
    mem=[]
    with subprocess.Popen(['node',*command],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
        h=header(child)
        arrays=pack(child,h,groups,memory=mem,retain_atoms=True)
        child.stdin.close()
        assert not child.wait()
    previous=list(map(json.loads,(base/key/'input4.jsonl').open()))
    rows=list(map(json.loads,path.open()))
    assert len(rows)==len(mem)==len(previous)==before[key]['rows']
    keep=[]; reasons=Counter();added=refs=0
    for i,(r,p) in enumerate(zip(rows,previous,strict=True)):
        for field in ['id','doc','input','context','before','after','syntax','turns','world','output','replySyntax']:
            assert r.get(field)==p.get(field),(key,i,field)
        a=r.get('relabel') or {}
        assert a.get('originalLabels',r['labels'])==p['labels'],(key,i)
        if a.get('refs'):refs+=1
        if 'reason' in a:reasons[a['reason']]+=1
        else:
            assert a.get('refs',0)==len(a.get('bindings',[]))
            added+=a.get('added',0)
            keep.append(i)
    assert refs==before[key]['references'],(key,refs,before[key])
    summary=dict(source=key,rows=len(rows),retained=len(keep),added=added,omitted=reasons,withObject=refs,original=before[key]['trace'])
    print(key,summary,flush=True)
    tag=folder.name
    auditDir=out/('bound' if variant=='bind' else 'nominal')
    auditDir.mkdir(exist_ok=True)
    evidence=auditDir/(tag+'.jsonl.gz')
    raw=b''.join((json.dumps(dict(i=i,**(r.get('relabel') or {})),separators=(',',':'))+'\n').encode() for i,r in enumerate(rows))
    if evidence.exists():assert gzip.decompress(evidence.read_bytes())==raw
    else:evidence.write_bytes(gzip.compress(raw,mtime=0))
    summary['audit']=sha(raw)
    (auditDir/(tag+'.json')).write_text(json.dumps(summary,indent=2)+'\n')
    if not keep:return
    # Compare every world, previous turn and request to the archived input before
    # the first prediction. The appended training targets are allowed to differ.
    with np.load(base/key/'input4.npz') as original:
        lens=original['lens']
        oldgold=original['gold']
        oldwire=original['wire']
        oldmask=original['mask'] if 'mask' in original else None
        assert np.array_equal(original['memory'],mem)
        def prefixes(z,w,length,labels):
            limit=labels[np.r_[True,np.diff(labels[:,0])!=0],1]+1
            starts=length.cumsum()-length
            ids=w[np.concatenate([np.arange(j,j+k) for j,k in zip(starts,limit,strict=True)])]
            sizes=z['sizes'];pos=sizes.cumsum()-sizes
            return limit,z['types'][ids],sizes[ids],z['terms'][pos[ids]]
        for x,y in zip(prefixes(original,oldwire,lens,oldgold),prefixes(arrays,arrays['wire'],arrays['lens'],arrays['gold']),strict=True):
            assert np.array_equal(x,y),key
    include=np.zeros(len(rows),bool)
    include[keep]=True
    arrays['memory']=np.array(mem,dtype=np.int64)[include]
    arrays['wire']=arrays['wire'][np.repeat(include,arrays['lens'])]
    arrays['lens']=arrays['lens'][include]
    arrays['dev']=arrays['dev'][include]
    gold=arrays['gold']
    gold=gold[include[gold[:,0]]]
    gold[:,0]=np.cumsum(include)[gold[:,0]]-1
    arrays['gold']=gold
    if oldmask is not None:
        starts=np.r_[0,np.flatnonzero(np.diff(oldgold[:,0]))+1,len(oldgold)]
        parts=[]
        for i in keep:
            old=oldmask[starts[i]:starts[i+1]]
            extra=rows[i].get('relabel',{}).get('added',0)
            assert not extra or np.all(old>0)
            parts.append(np.ones(len(old)+extra,dtype=old.dtype) if extra else old)
        arrays['mask']=np.concatenate(parts)
        assert len(gold)==len(arrays['mask'])
    lines=''.join(json.dumps(rows[i],separators=(',',':'))+'\n' for i in keep)
    prefix.with_suffix('.jsonl').write_text(lines)
    np.savez_compressed(prefix.with_suffix('.npz'),**arrays)
    meta=dict(menu=h['config'],input='input4',source=key,accepted=summary['audit'],trace=sha(lines.encode()),rows=len(keep))
    prefix.with_suffix('.json').write_text(json.dumps(meta,indent=2)+'\n')
if __name__=='__main__':
    dest=Path(sys.argv[1])
    lane,lanes=map(int,sys.argv[2:4])
    keys=[key for key,v in before.items() if v['references'] and 'lookup41-' not in key]
    if variant=='bind':
        keys=[k for k in keys if k.startswith('mass38/pairs39-') or k in ('mass38/drawPlans38','stories35/scene','mass38/drawFill39','exchanges-v1')]
        if len(sys.argv)>4:keys=sys.argv[4:]
    for i,key in enumerate(keys):
        if i%lanes==lane:repack(key,dest/key.replace('/','-'))
