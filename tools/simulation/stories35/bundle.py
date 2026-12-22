"""Pack every raw receipt byte for byte. Never overwrite or discard a failed run."""
import json,gzip,sys
from pathlib import Path
from hashlib import sha256
from collections import Counter
root=Path(__file__).resolve().parents[3]
folder=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription'
work=root/'runs/stories35'
names='concepts stories audit1 audit2 audit3 gaps confirm linked proof'.split()
def save(path,b):
    if path.exists():assert path.read_bytes()==b,path
    else:
        assert '--check' not in sys.argv,path
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as f:f.write(b)
def compressed(b):return gzip.compress(b,compresslevel=7,mtime=0)
def raw(x):return (json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
def digest(b):return sha256(b).hexdigest()
def jsonl(name):return list(map(json.loads,name.read_bytes().splitlines()))
def receipts(base):
    paths=sorted([*base.glob('part-*.jsonl'),*base.glob('input-*.json'),*base.glob('replay/*.json')])
    return {str(p.relative_to(base)):p.read_bytes() for p in paths}
def pack(base):
    target=base/'receipts.jsonl.gz'
    if '--restore' in sys.argv:
        for t in map(json.loads,gzip.decompress(target.read_bytes()).splitlines()):
            p=base/t['path']
            assert p.resolve().is_relative_to(base.resolve()) and not p.is_symlink()
            value=t['body'].encode()
            assert digest(value)==t['sha256']
            save(p,value)
    data=receipts(base)
    content=b''.join(raw(dict(path=k,sha256=digest(v),body=v.decode())) for k,v in data.items())
    if not target.exists():save(target,compressed(content))
    assert gzip.decompress(target.read_bytes())==content
    assert len(data)>0
    jobs=[json.loads(v) for k,v in data.items() if k.startswith('part-')]
    keys=set(j['i'] for j in jobs)
    inputs=base/'inputs.jsonl'
    assert keys==set(range(len(jsonl(inputs)) if inputs.exists() else len(list(base.glob('input-*.json')))))
    assert all(j['provider']=='claude-code' for j in jobs)
    return dict(jobCount=len(jobs),errors=sum(bool(j.get('error')) for j in jobs),
        models=Counter(j.get('model','missing') for j in jobs),files=len(data),sha256=digest(target.read_bytes()))
if __name__=='__main__':
    out={name:pack(folder/name) for name in names}
    if '--restore' not in sys.argv:
        for source,dest in [('scene.jsonl','expanded.jsonl.gz'),('assignments.jsonl','admission.jsonl.gz')]:
            path=folder/'stories'/dest
            content=(work/source).read_bytes()
            if not path.exists():save(path,compressed(content))
            assert gzip.decompress(path.read_bytes())==content
            out[dest]=dict(rows=len(content.splitlines()),sha256=digest(content),compressed=digest(path.read_bytes()))
        save(folder/'stories/bundle.json',(json.dumps(out,indent=2)+'\n').encode())
    print('Raw receipts',sum(r.get('files',0) for r in out.values()),'commands',sum(r.get('jobCount',0) for r in out.values()))
