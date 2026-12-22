"""Count typed operations and adjacent role identities over a single actual training schedule."""
import json,gzip,sys
from collections import Counter
from schedule import digest,logs,read,save,dump,here
sys.path.insert(0,str(here.parent/'product38'))
from exposures import packed, plan_stream,registered,signature,panels

stage=sys.argv[1]
path=logs/stage
spec=read(path/'schedule.json')
table=list(plan_stream(registered))
train,masked,dev=Counter(),Counter(),Counter()
sources={}
def observe(rows,counter):
    for j,(part,scored) in enumerate(rows):
        for n in range(1,2+(j>0)):
            key=signature(part) if n==1 else signature(rows[j-1][0],part)
            where=counter if scored and (n==1 or rows[j-1][1]) else masked
            where[key]+=1
for name,entry in spec['sources'].items():
    if entry['rows']:
        for row in packed(name,name+'/input4',sources):observe(row,train)
    else:
        sources[name]=dict(source=name+'/input4',rows=0,trace=entry['trace'],excludedPrefix=0)
    assert sources[name]['rows']==entry['rows'] and sources[name]['trace']==entry['trace']
for _,row in panels(sources):observe(row,dev)
keys={(a,b,i) for a,b,i,_,_ in table}
assert keys.issuperset(train) and keys.issuperset(dev)
assert sum(n for (a,b,i),n in train.items() if b=='-')==sum(spec['operations'].values())-spec['rows']
rows=['first\tsecond\tidentity\ttrain\tmasked\tvisibleControls']
for a,b,i,_,_ in table:
    key=(a,b,i)
    rows.append('\t'.join(map(str,(*key,train[key],masked[key],dev[key]))))
save(path/'patterns.tsv.gz',gzip.compress(('\n'.join(rows)+'\n').encode(),mtime=0))
report=dict(menu=spec['menu'],schedule=digest(path/'schedule.json'),sources=sources,
            controls='short300 and stories84 frozen cases. Counts of typed contracts, no inference.',
            total=len(keys),seen=len(train),empty=len(keys-train.keys()),visible=len(dev),visibleOnly=len(dev.keys()-train.keys()))
dump(path/'inventory.json',report)
print(stage,len(keys),len(train),report['empty'],report['visibleOnly'])
