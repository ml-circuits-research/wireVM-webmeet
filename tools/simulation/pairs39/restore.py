"""Restore the two training streams from committed gzip data and verify their exact bytes."""
import gzip,json,os
from pathlib import Path
from hashlib import sha256
root=Path(__file__).resolve().parents[3]
ledger=root/'tests/lineage/simulation/pairs39'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/pairs39'
def digest(path):
    hasher=sha256()
    with path.open('rb') as f:
        while chunk:=f.read(1024*1024):
            hasher.update(chunk)
    return hasher.hexdigest()
def restore():
    full=json.loads((ledger/'full.json').read_bytes())
    first=json.loads((ledger/'first.json').read_bytes())
    extra=json.loads((ledger/'supplement-revision.json').read_bytes())
    assert first['inputs']==full['inputs']
    for k,value in full['archive'].items():
        assert digest(data/(k+'.jsonl.gz'))==value
    base=Path('/dev/shm')/('pairs39-'+full['inputs'][:12])
    base.mkdir(exist_ok=True)
    for name,report in [('pairs39-first',first),('pairs39',full)]:
        scene=base/('training-'+report['scene']+'.jsonl')
        n=report['counts']['accepted']
        if not scene.exists():
            parents=set()
            with gzip.open(data/'accepted.jsonl.gz','rb') as f,scene.open('xb') as g:
                for j in range(n):
                    line=f.readline()
                    entry=json.loads(line)
                    assert entry['status']=='accepted' and entry['split']=='train'
                    parents.add(entry['parent'])
                    g.write(line)
                last=f.readline()
                assert not last or json.loads(last)['parent'] not in parents
                assert name!='pairs39' or not last
            assert len(parents)==report['parents']
        assert digest(scene)==report['scene']
        target=root/'runs'/name/'scene.jsonl'
        target.parent.mkdir(parents=True,exist_ok=True)
        if target.is_symlink() or target.exists():
            assert target.samefile(scene)
        else:
            os.symlink(scene,target)
        print(name,n,report['scene'])
    source=data/'supplement-revision.jsonl.gz'
    assert digest(source)==extra['archive']
    dest=base/('training-'+extra['scene']+'.jsonl')
    if not dest.exists():
        with dest.open('xb') as f:
            f.write(gzip.decompress(source.read_bytes()))
    assert digest(dest)==extra['scene']
    additional=root/'runs/pairs39-revision/scene.jsonl'
    additional.parent.mkdir(exist_ok=True)
    if additional.is_symlink() or additional.exists():
        assert additional.samefile(dest)
    else:
        os.symlink(dest,additional)
    print('pairs39-revision',extra['accepted'],extra['scene'])
if __name__=='__main__':
    restore()
