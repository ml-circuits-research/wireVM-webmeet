"""Reconstruct each training schedule by typed slot pattern together with the fixed public panels."""
from pathlib import Path
import sys,json,collections,gzip
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'product38'))
import exposures as e
out=e.root/'tests/lineage/simulation/mass38'
stage=sys.argv[1]
data=[]
for mode in ['toolVSS','wireVSS']:
    key=f'{mode}-mass38-{stage}-731'
    source=e.root/'runs/mass38'/key
    dest=e.root/'models'/mode/'weights/candidates/mass38'
    dest.mkdir(exist_ok=True,parents=True)
    for ext in ('.zip','.json'):
        a=source.with_suffix(ext)
        if a.exists():e.save(dest/a.name,a.read_bytes())
    info=e.load(dest/(key+'.json'))
    assert e.sha((dest/(key+'.zip')).read_bytes())==info['sha256']
    data.append(info)
assert data[0]['coverage']==data[1]['coverage']
packs={key:key+'/input4' for key in data[0]['coverage']}
fields=[*packs,*e.evaluation]
inputs={}
seen=collections.defaultdict(collections.Counter)
whole=collections.defaultdict(collections.Counter)
counts=collections.Counter()
def observe(key,entries):
    counts[key]+=1
    for j,(item,ok) in enumerate(entries):
        if not ok:continue
        a=e.signature(item)
        seen[a][key]+=1
        if len(entries)==1:whole[a][key]+=1
        if j>0 and entries[j-1][1]:
            pair=e.signature(entries[j-1][0],item)
            seen[pair][key]+=1
            if len(entries)==2:whole[pair][key]+=1
for name,path in packs.items():
    for entry in e.packed(name,path,inputs):observe(name,entry)
    assert data[0]['coverage'][name]['rows']==counts[name]
for key,entries in e.panels(inputs):observe(key,entries)
assert counts['short300']==300 and counts['stories84']==84
registry=e.registered
if stage in ('lookup','authored','balanced45','mixed51','named51','relabel54'):
    # This is an opt-in registry. The types and operation list are unchanged.
    # The only new valid values are speech.ack and the current user turn.
    assert all(info['params']['acknowledgement'] for info in data)
    assert {p['op'] for p in registry if p['status']=='registry-disabled'}=={'tool.dialog-reply'}
    registry=[dict(p, status='wanted') if p['op']=='tool.dialog-reply' else p for p in registry]
rows=list(e.plan_stream(registry))
keys={(a,b,i) for a,b,i,_,_ in rows}
assert set(seen)<=keys
stats=collections.defaultdict(collections.Counter)
def entries():
    for a,b,i,reuse,status in rows:
        k=a,b,i
        vals=seen[k]
        num=sum(vals[p] for p in packs)
        kind='single' if b=='-' else 'pair'
        stats[kind]['total']+=1
        stats[kind]['covered']+=int(num>0)
        for p in fields:stats[kind][p]+=int(vals[p]>0)
        yield [a,b,i,reuse,status,num]+[s[k][p] for s in [seen,whole] for p in fields]
e.table(str(out/(stage+'.tsv.gz')),['first','second','identity','reuse','status','train']+
        [p+'.'+m for m in ('hits','whole') for p in fields],entries())
report=dict(stage=stage,sources=inputs,rows=counts,coverage=stats,missing=data[0]['missing'])
if stage in ('lookup','authored','balanced45','mixed51','named51','relabel54'):
    report['restrictions']={'tool.dialog-reply':{'choice':'speech.ack','source':'user'}}
e.save(out/(stage+'.json'),(json.dumps(report,indent=2)+'\n').encode())
print(counts,stats)
