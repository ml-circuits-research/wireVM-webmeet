"""Feed completed packets to one supervised replay while writers finish other packets."""
from pathlib import Path
import subprocess,json,sys
from collections import Counter
import numpy as np
from merge import run,root,materialize,save
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'fit31'))
from prepare import pack,digest,read,dump
dest=run/'scene'
dest.mkdir()
trace=dest/'input4.jsonl'
source=run/'scene.jsonl'
log=[]
memory=[]
def stream():
    for row in materialize():
        log.append(row)
        yield row
with subprocess.Popen(['node',here.parent/'fit31/encode.mjs','input4',trace],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
    header=read(child)
    arrays=pack(child,header,stream(),memory=memory,retain_atoms=True)
    child.stdin.close()
    assert child.wait()==0
save(source,log)
screen=root.parent/'nlu-demo/benchmarks/webmeet/scripts/context/fit31/overlap.py'
import importlib.util
spec=importlib.util.spec_from_file_location('screen',screen)
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m.train=source
sys.argv=[sys.argv[0],str(dest/'overlap.json')]
m.main()
assert not json.loads((dest/'overlap.json').read_bytes())['matches']
audit=list(map(json.loads,trace.read_bytes().splitlines()))
assert len(memory)==len(log)==len(audit)
for row,t in zip(log,audit,strict=True):
    assert all(row[k]==t[k] for k in ('id','parent','writer'))
    assert t['context']['condition']=='input4'
    assert t['context']['turns']==['user','assistant']*len(row['history'])
slots=[q for r in audit for q in r['candidates']]
info=dict(menu=header['config'],input='input4',accepted=digest(source),overlap=digest(dest/'overlap.json'),
          trace=digest(trace),encoder=digest(here.parent/'fit31/encode.mjs'),rows=len(log),
          parents=len({r['parent'] for r in log}),withHistory=sum(bool(r['history']) for r in log),
          writer=dict(Counter(r['writer'] for r in log)),excluded=Counter(e['reason'] for r in audit for e in r['excluded']),
          rowsWithContrasts=sum(bool(r['candidates']) for r in audit),arguments=len(slots),
          fixedCompetitor=sum(len(s['others'])==1 for s in slots),competitors=sum(len(s['others']) for s in slots),
          decisions=len(arrays['gold']))
with (dest/'input4.npz').open('xb') as f:np.savez_compressed(f,**arrays,memory=np.array(memory,dtype=np.int64))
dump(dest/'input4.json',info)
print({k:v for k,v in info.items() if k!='menu'})
