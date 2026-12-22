"""Freeze all receipts, filter by family, then encode executable labels. Run via pworker."""
import sys,json,gzip,collections,hashlib,os,re
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess
here=Path(__file__).resolve().parent
root=here.parents[2]
base=root/'runs'
batch=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/lookup41'
lineage=root/'tests/lineage/simulation/lookup41'
web=root.parent/'nlu-demo/benchmarks/webmeet'
sys.path.insert(0,str(web/'scripts/context/fit31'))
import overlap
def read(f):return json.loads(f.read_bytes())
def compact(v):return (json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def save(path,data):
    path.parent.mkdir(exist_ok=True,parents=True)
    if path.exists():assert path.read_bytes()==data,path
    else:
        with path.open('xb') as f:f.write(data)
def sha(x):return hashlib.sha256(x).hexdigest()
def materialize(source,variants,workers,work,restore=False):
    name='lookup41-'+source+'-'+variants.replace(',','-')
    in_file=batch/(source+'.jsonl.gz')
    request=gzip.decompress(in_file.read_bytes())
    plans={q['id']:q for q in map(json.loads,request.splitlines())}
    captures={}
    for variant in variants.split(','):
        path=batch/'receipts'/(source+'-'+variant+'.jsonl.gz')
        if restore:
            rows=list(map(json.loads,gzip.decompress(path.read_bytes()).splitlines()))
        else:
            files=list((work/(source+'-'+variant)).glob('*.jsonl'))
            rows=[json.loads(s) for f in files for s in f.read_bytes().splitlines()]
            rows.sort(key=lambda r:r['id'])
            assert len(rows)==(100 if variant=='agent45' else len(plans)*len(variant.split('-')))==len({q['id'] for q in rows})
            save(path,gzip.compress(b''.join(map(compact,rows)),compresslevel=4,mtime=0))
        for r in rows:
            assert plans[r['origin']]['parent']==r['parent'] and r['id'] not in captures
            captures[r['id']]=r
    held={overlap.key(u) for p in overlap.checks for u in overlap.utterances(p)}
    for k in ['invariance35','stories35']:held.update(read(web/'cases/context'/k/'exclude.json'))
    for file in [lineage/'cases.jsonl',lineage/'transfer.jsonl']:
        if file.exists():held.update(overlap.key(json.loads(s)['text']) for s in file.read_bytes().splitlines())
    book=read(root.parent/'sop-llm-dataset/worlds/diagram/editor/lookup-extension.json')
    words=[k for x in book.values() if isinstance(x,dict) for k in x]
    reserved=re.compile(r'(?<!\w)(?:'+'|'.join(map(re.escape,words))+r')(?!\w)',re.I)
    bad=set()
    seen=set()
    groups=collections.defaultdict(list)
    reasons=collections.Counter()
    authors=collections.Counter()
    for r in captures.values():
        parent=r['parent']
        if r.get('say') and overlap.key(r['say']) in held:bad.add(parent)
        if not r['accepted']:
            e=r['error']
            reasons['overlap' if 'would overlap' in e else e.split('"')[0].split('\n')[0][:70]]+=1
            continue
        orig=plans[r['origin']]
        row={**r,'history':[],'focus':orig.get('focus',''),'scene':orig['scene'],'split':'train'}
        assert orig['split']=='train' and not orig.get('history')
        if reserved.search(compact(row).decode()):bad.add(parent)
        k=(r['origin'],overlap.key(r['say']))
        if k in seen:
            reasons['duplicate on same board']+=1
            continue
        seen.add(k)
        groups[parent].append(row)
    parts=[[] for _ in range(workers)]
    for parent,group in groups.items():
        if parent in bad:continue
        authors.update(q['writer'] for q in group)
        min(parts,key=len).extend(group)
    origins=sorted({r['origin'] for part in parts for r in part})
    metadata=dict(name=name,input=sha(request),attempts=len(captures),rejected=dict(reasons),excludedParents=sorted(bad),
                  rows=sum(map(len,parts)),origins=len(origins),uniqueText=len({r['say'] for part in parts for r in part}),
                  parents=len(groups.keys()-bad),writer=dict(authors),shards={})
    save(lineage/(name+'.ids.gz'),gzip.compress(compact(origins),mtime=0))
    for i,rows in enumerate(parts):
        key=name+'-'+str(i)
        assert rows
        data=work/key/'scene.jsonl'
        save(data,b''.join(map(compact,rows)))
        for folder in [base/key,base/'mass38'/key]:
            src=work/('tensor-'+key) if folder.parent.name=='mass38' else data.parent
            src.mkdir(exist_ok=True)
            if not folder.exists():folder.symlink_to(src,target_is_directory=True)
            assert folder.resolve()==src.resolve()
        metadata['shards'][key]=len(rows)
    print(metadata,flush=True)
    save(lineage/(name+'.json'),(json.dumps(metadata,indent=2)+'\n').encode())
    def encode(key):
        if not (base/'mass38'/key/'input4.json').exists():
            subprocess.run([sys.executable,'-Bu',here.parent/'mass38/pack.py',key],check=True,
                env={**os.environ,'WEBMEET_ACK':'1' if source in ('controls','controls45') else '0'})
        info=read(base/'mass38'/key/'input4.json')
        assert info['rows']==metadata['shards'][key]
    with ThreadPoolExecutor(workers) as pool:list(pool.map(encode,metadata['shards']))
if __name__=='__main__':
    source,variants,workers,work,*options=sys.argv[1:]
    materialize(source,variants,int(workers),Path(work),options==['--restore'])
