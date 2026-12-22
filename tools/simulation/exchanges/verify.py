"""Prove matching labels and turn order before fitting. No evaluation inputs."""
import hashlib,json,sys,collections,gzip
from pathlib import Path
root=Path(__file__).resolve().parents[3]
dest=root/'runs/exchanges-v1'
audit=root/'tests/lineage/simulation/exchanges'
stored=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/exchanges-v1'
data=[]
counts={}
for i in range(1,6):
    file=dest/f'input{i}.jsonl'
    b=file.read_bytes()
    meta=json.loads(file.with_suffix('.json').read_bytes())
    assert meta['trace']==hashlib.sha256(b).hexdigest()
    rows=list(map(json.loads,b.splitlines()))
    assert len(rows)==9822
    count=collections.Counter()
    for t in rows:
        assert t['condition']==f'input{i}'
        assert not t['turns'] if i==1 else all(v=='user' or (i in (3,4) and v=='assistant') for v in t['turns'])
        count['pastRequest']+=int('user' in t['turns'])
        count['pastResponse']+=int('assistant' in t['turns'])
        count['bodyReadings']+=int(bool(t['replySyntax']))
        count['turns']+=1
    data.append(rows)
    counts[f'input{i}']=dict(count,sha256=meta['trace'],menu=meta['menu']['dataset'])
for group in zip(*data,strict=True):
    for key in ('world','syntax','labels','output','body','previous','request'):
        assert len({r[key] for r in group})==1
    for key in ('turns','history','replySyntax','reply'):
        assert group[2][key]==group[3][key] and group[1][key]==group[4][key]
    assert [s for s in group[3]['turns'] if s=='user']==group[1]['turns']
    assert bool(group[3]['body'])==bool(group[3]['replySyntax'])
    if group[3]['turns']:
        assert group[3]['turns'][-1]=='assistant'
        assert all(x!=y for x,y in zip(group[3]['turns'],group[3]['turns'][1:]))
text=json.dumps(counts,indent=2)+'\n'
print(text)
def write(path,b):
    if '--check' in sys.argv:assert path.read_bytes()==b
    else:
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as f:f.write(b)
write(audit/'training.json',text.encode())
write(stored/'turns.jsonl.gz',gzip.compress((dest/'input4.jsonl').read_bytes(),mtime=0))
