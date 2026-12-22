"""Compare the same visible requests, keeping gains and regressions by id."""
from collections import Counter,defaultdict
import json,gzip,sys
from pathlib import Path
from hashlib import sha256
root=Path(__file__).resolve().parents[3]
panels=root.parent/'nlu-demo/benchmarks/webmeet/results/context/stories35/controls'
audit=root/'tests/lineage/simulation'
mode,parent,stage=sys.argv[1:]
assert mode in ('wireVSS','toolVSS')
read=lambda path:json.loads(path.read_bytes())
sha=lambda path:sha256(path.read_bytes()).hexdigest()

def load(stage):
    folder=panels/f'{mode}-mass38-{stage}-731'
    prefix=audit/'lookup41'/f'{mode}-{stage}-'
    archive=root/'models'/mode/'weights/candidates/mass38'/f'{folder.name}.zip'
    weights=sha(archive)
    assert weights==read(archive.with_suffix('.json'))['sha256']
    source=folder/'diagram.jsonl'
    diagram=list(map(json.loads,source.open()))
    assert len(diagram)==300 and all(r['weights']==weights for r in diagram)
    data={'short':{r['id']:dict(group=r['group'],passTest=r['pass']) for r in diagram}}
    raw={str(source.relative_to(root.parent)):sha(source)}
    for kind in ['transfer','cases']:
        path=Path(str(prefix)+kind+'.jsonl.gz')
        meta=read(Path(str(prefix)+kind+'.json'))
        assert meta['weights']==weights
        rows=gzip.decompress(path.read_bytes())
        assert sha256(rows).hexdigest()==meta['raw']
        raw[str(path.relative_to(root.parent))]=sha(path)
        data[kind]={}
        for r in map(json.loads,rows.splitlines()):
            flags=r['base']['flags']
            group=str(flags.get('goals',r['category']))
            data[kind][r['id']]=dict(group=group,passTest=flags['pass'])
        assert len(data[kind])==meta['totals']['base']['n']
    return data,dict(weights=weights,raw=raw)

a,base=load(parent)
b,current=load(stage)
report=dict(mode=mode,parent=parent,stage=stage,base=base,candidate=current,panels={})
for kind,original in a.items():
    groups=defaultdict(Counter)
    ids=defaultdict(list)
    assert original.keys()==b[kind].keys()
    for uid,row in original.items():
        other=b[kind][uid]
        assert row['group']==other['group']
        key={(True,True):'kept',(False,False):'stillFailed',(True,False):'lost',(False,True):'gained'}[(row['passTest'],other['passTest'])]
        for group in ['all',row['group']]:groups[group].update(rows=1,before=int(row['passTest']),after=int(other['passTest']),**{key:1})
        ids[key].append(uid)
    report['panels'][kind]=dict(groups=groups,ids=ids)
    print(mode,kind,dict(groups['all']))
target=audit/stage/(mode+'-against-'+parent+'.json')
if target.exists():
    assert read(target)==report
else:
    target.write_text(json.dumps(report,indent=2)+'\n')
