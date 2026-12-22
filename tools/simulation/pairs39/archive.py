"""Publish complete, whole-parent cohorts. The small cohort is a fixed subset of the full training data."""
from collections import Counter,defaultdict
from itertools import groupby
from contextlib import ExitStack
from pathlib import Path
from prepare import allocation,scratch,ledger,root,save,data,digest,author,campaign
import sys,os,gzip,json
pilot=json.loads(Path(__file__).with_name('pilot.json').read_text())
assert pilot['inputs']==allocation['inputs']
assert pilot['order']==['packet % 4','packet','key']
order=sorted(range(allocation['packets']),key=lambda i:(i%4,i))
def receipt(i):
    path=scratch/f'packet-{i}.jsonl.gz'
    return path/'receipt.gz' if path.is_dir() else path
def missing(i):
    return not receipt(i).exists()
def count():
    result=Counter()
    seen=0
    for i in order:
        if missing(i):
            break
        with gzip.open(receipt(i),'rb') as f:
            for raw in f:
                result[json.loads(raw)['status']]+=1
        seen+=1
    return seen,result
def link(path,generated):
    if path.exists() or path.is_symlink():
        assert path.samefile(generated)
    else:
        os.symlink(generated,path)
def run(mode):
    small=mode=='first'
    n,have=count()
    print('available initial packets',n,have)
    if mode=='progress':
        return
    assert mode in ('first','all')
    assert (small and have['accepted']>=pilot['rows']) or n==len(order)
    output=root/'runs'/('pairs39-first' if small else 'pairs39')
    output.mkdir(exist_ok=True)
    split='first' if small else 'full'
    category=Counter()
    errors=Counter()
    requests=Counter()
    byForm=Counter()
    writers=Counter()
    parents=Counter()
    allParents=Counter()
    goals=defaultdict(Counter)
    identities,models,readers=set(),set(),set()
    files={}
    info={'split':'train','name':split,'source':campaign,'inputs':allocation['inputs'],'packets':[]}
    staged=scratch/(split+'-scene.jsonl')
    with ExitStack() as stack:
        sinks={}
        if not small:
            for key in ['accepted','action-only','failed']:
                filename=scratch/(key+'.jsonl.gz')
                raw=stack.enter_context(filename.open('wb'))
                sinks[key]=stack.enter_context(gzip.GzipFile(fileobj=raw,mode='wb',filename='',compresslevel=5,mtime=0))
        scene=stack.enter_context(staged.open('wb'))
        for i in order:
            if missing(i):break
            src=(author/f'part-{i}.jsonl').read_bytes()
            sha=digest(src)
            record=json.loads(src)
            world=scratch/f'witness-{i}.jsonl.gz'
            with gzip.open(world,'rb') as f:
                goalsByID={r['id']:r for r in map(json.loads,f)}
            path=receipt(i)
            with gzip.open(path,'rb') as f:
                rows=[(json.loads(raw),raw) for raw in f]
            assert list(goalsByID)==record['ids']==[r['id'] for r,_ in rows]
            info['packets'].append({'index':i,'receipt':sha,'replay':digest(path.read_bytes())})
            for parent,group in groupby(enumerate(rows),key=lambda p:p[1][0]['parent']):
                assert parent not in allParents
                for k,(q,raw) in group:
                    assert q['source']==sha
                    assert q['receipt']==dict(campaign=campaign,index=i,key=k)
                    assert q['split']=='train'
                    assert q['id'] not in identities
                    w=goalsByID[q['id']]
                    assert w['parent']==parent
                    identities.add(q['id'])
                    status=q['status']
                    allParents[parent]+=1
                    category[status]+=1
                    readers.add(q['reader'])
                    models.add(q['menu'])
                    if not small:
                        sinks[status].write(raw)
                    for slot in w['indices']:
                        goals[w['calls'][slot]['type']][status]+=1
                    if status!='accepted':
                        errors[q['stage']]+=1
                        continue
                    for field in ['calls','reply','after','scene','focus','afterFocus','history']:
                        assert q[field]==w[field]
                    assert q['afterPending']==w['pending'] and q['pending'] is None
                    assert q['writerModel']==record['model'] and q['say'] and q['syntax'] and q['replySyntax']
                    assert len(q['targets'])==len(q['calls'])+1 and q['targets'][-1][1]==0
                    requests[' '.join(q['say'].split()).lower()]+=1
                    writers[q['writerModel']]+=1
                    parents[parent]+=1
                    byForm[q['group']]+=1
                    scene.write(raw)
                if small and category['accepted']>=pilot['rows']:
                    break
            if small and category['accepted']>=pilot['rows']:
                break
    assert len(readers)==len(models)==1
    info.update(counts=category,stages=errors,writer=writers,form=byForm,reader=next(iter(readers)),menu=next(iter(models)),
             parents=len(parents),offeredParents=len(allParents),labelsPerFamily=Counter(parents.values()),
             distinctText=len(requests),byOperation=goals)
    if not small:
        assert len(identities)==allocation['rows'] and len(allParents)==allocation['parents']
        messages={m['id']:m for m in map(json.loads,(author/'messages.jsonl').open())}
        assert messages.keys()==identities
        for k in sinks:
            raw=(scratch/(k+'.jsonl.gz')).read_bytes()
            for row in map(json.loads,gzip.decompress(raw).splitlines()):
                original=messages[row['id']]
                for field in ('id','parent','receipt','say'):
                    assert row.get(field)==original.get(field)
            save(data/(k+'.jsonl.gz'),raw)
            files[k]=digest(raw)
        info['messages']=digest((author/'messages.jsonl').read_bytes())
        info['archive']=files
        first=(scratch/'first-scene.jsonl')
        if first.exists():
            with staged.open('rb') as f:
                assert f.read(first.stat().st_size)==first.read_bytes()
    info['scene']=digest(staged.read_bytes())
    dest=scratch/('training-'+info['scene']+'.jsonl')
    if not dest.exists():
        with staged.open('rb') as f,dest.open('xb') as g:
            while part:=f.read(1024*1024):g.write(part)
    assert digest(dest.read_bytes())==info['scene']
    save(ledger/(split+'.json'),(json.dumps(info,sort_keys=True,indent=2)+'\n').encode())
    link(output/'scene.jsonl',dest)
    print(split,info['scene'],category,errors,len(parents),byForm)
if __name__=='__main__':
    run(sys.argv[1])
