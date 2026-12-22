"""Index the frozen witnesses by whole author packet. No actor, parsing or inference."""
from hashlib import sha256
import gzip,json
from pathlib import Path
root=Path(__file__).resolve().parents[3]
ledger=root/'tests/lineage/simulation/pairs39'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/pairs39'
campaign='pairsauthor39'
author=data.parent/'backward31/subscription'/campaign
summary=json.loads((ledger/'summary.json').read_text())
allocation=json.loads((author/'allocation.json').read_text())
scratch=Path('/dev/shm')/('pairs39-'+allocation['inputs'][:12])
def digest(payload):
    return sha256(payload).hexdigest()
def save(path,raw):
    if path.exists():
        assert path.read_bytes()==raw
    else:
        with path.open('xb') as f:
            f.write(raw)
def compress(rows):
    return gzip.compress(b''.join(rows),mtime=0,compresslevel=5)
def same(file,source):
    lines=file.read_bytes().splitlines()
    assert digest(b'['+b','.join(lines)+b']')==source
    return list(map(json.loads,lines))
def prepare():
    scratch.mkdir(exist_ok=True)
    assert allocation['split']=='train' and not allocation['secondReader']
    plans=same(author/'plans.jsonl',allocation['plans'])
    packets=same(author/'inputs.jsonl',allocation['inputs'])
    byID={b['id']:b for b in plans}
    assert len(byID)==len(plans)==allocation['rows']==summary['worlds']
    owners={}
    mapped={}
    for i,p in enumerate(packets):
        assert p['i']==i
        prompt=Path(__file__).with_name('system.txt').read_bytes()
        assert digest(prompt)==summary['system'] and p['body']['system']==prompt.decode().strip()
        brief=json.loads(p['body']['messages'][0]['content'])
        assert len(brief)==len(p['ids'])
        for k,id in enumerate(p['ids']):
            t=byID[id]
            assert owners.setdefault(t['parent'],i)==i
            assert id not in mapped
            mapped[id]=i
            assert brief[k]==dict(key=k,**{key:v for key,v in t.items() if key not in ('id','parent')})
    assert len(owners)==allocation['parents'] and mapped.keys()==byID.keys()
    slices=[{} for _ in packets]
    for file,sha in summary['files'].items():
        if not file.startswith('typed-'):continue
        assert digest((data/file).read_bytes())==sha
        with gzip.open(data/file,'rb') as f:
            for raw in f:
                w=json.loads(raw)
                id=w['id']
                assert byID[id]==w['brief']
                slices[mapped[id]][id]=raw
    provenance={}
    for i,rows in enumerate(slices):
        pack=compress(rows[x] for x in packets[i]['ids'])
        save(scratch/f'witness-{i}.jsonl.gz',pack)
        provenance[i]=digest(pack)
    save(scratch/'witness.json',(json.dumps(provenance)+'\n').encode())
    print(scratch,len(packets))
if __name__=='__main__':
    prepare()
