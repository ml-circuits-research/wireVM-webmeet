"""Split a large archived train pack for parallel CPU encoding, keeping each parent together."""
import hashlib,json,tempfile,sys
from pathlib import Path
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import subprocess
here=Path(__file__).resolve().parent
root=here.parents[2]
def split(name,parts,workers):
    base=root/'runs'
    src=base/name/'scene.jsonl'
    holdout=set(json.loads((root/'tests/lineage/simulation/find39/split.json').read_bytes())['development'])
    groups=defaultdict(list)
    ids=set()
    sha=hashlib.sha256()
    with src.open('rb') as f:
        for raw in f:
            r=json.loads(raw)
            assert r['split']=='train' and r['id'] not in ids and r['parent'] not in holdout
            sha.update(raw)
            groups[r['parent']].append(raw)
            ids.add(r['id'])
    chunks=[[] for _ in range(parts)]
    sizes=[0]*parts
    for rows in groups.values():
        k=sizes.index(min(sizes))
        sizes[k]+=len(rows)
        chunks[k].extend(rows)
    keys=[]
    for k,chunk in enumerate(chunks):
        key=f'{name}-{k:02d}'
        loc=base/key
        loc.mkdir(exist_ok=True)
        target=loc/'scene.jsonl'
        if not target.exists():
            with tempfile.NamedTemporaryFile(prefix=key+'-',dir='/dev/shm',delete=False) as stream:
                file=Path(stream.name)
                stream.writelines(chunk)
            target.symlink_to(file)
        assert target.read_bytes()==b''.join(chunk)
        keys.append(key)
    info=dict(name=name,digest=sha.hexdigest(),rows=len(ids),parents=len(groups),shards=dict(zip(keys,sizes)))
    manifest=base/'mass38'/(name+'-sources.json')
    if manifest.exists():assert json.loads(manifest.read_bytes())==info
    else:manifest.write_text(json.dumps(info,indent=2)+'\n')
    def encode(key):
        if not (base/'mass38'/key/'input4.json').exists():
            subprocess.run([sys.executable,'-Bu',here/'pack.py',key],check=True)
    print(info,flush=True)
    with ThreadPoolExecutor(workers) as pool:list(pool.map(encode,keys))
if __name__=='__main__':split(sys.argv[1],int(sys.argv[2]),int(sys.argv[3]))
