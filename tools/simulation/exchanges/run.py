"""Five observation conditions. Pack once per condition, fit both policies from the original checkpoints."""
from pathlib import Path
import hashlib,json,sys
import numpy as np
import torch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from mixed import load,fit
from fit import ROOT,digest
dest=ROOT/'runs/exchanges-v1'
dest.mkdir(exist_ok=True)
action,variant,*args=sys.argv[1:]
variants=['input'+str(i) for i in range(1,6)]
assert variant in variants
prefix=dest/variant
def prepare():
    trace=prefix.with_suffix('.jsonl')
    menu,arrays,memory,weights,mask,turns,tables=load('wireVSS','interleaved',experiment=[variant,trace])
    interrupt=arrays.pop('interruptDigest')
    assert len(arrays['gold'])==29871 and len(arrays['lens'])==9822
    meta=dict(menu=menu,turns=turns,tables=tables,interrupt=interrupt,
              roles=sorted(set(map(int,arrays['edges'][:,1]))),trace=digest(trace))
    with prefix.with_suffix('.npz').open('xb') as f:np.savez(f,**arrays,memory=memory,weights=weights,mask=mask)
    with prefix.with_suffix('.json').open('x') as f:json.dump(meta,f)
def train(mode):
    torch.set_num_threads(2)
    allmeta={v:json.loads((dest/(v+'.json')).read_text()) for v in variants}
    roles=sorted(set().union(*(r['roles'] for r in allmeta.values())))
    meta=allmeta[variant]
    assert meta['trace']==digest(prefix.with_suffix('.jsonl'))
    with np.load(prefix.with_suffix('.npz'),allow_pickle=False) as data:arrays=dict(data)
    arrays['interruptDigest']=meta['interrupt']
    prepared=meta['menu'],arrays,arrays.pop('memory'),arrays.pop('weights'),arrays.pop('mask'),meta['turns'],meta['tables']
    fit(mode,'interleaved',dict(toolVSS='sum',wireVSS='copied')[mode],dest,prepared,
        experiment=dict(condition=variant,roles=roles,trace=meta['trace']))
if action=='prepare':prepare()
elif action=='train':train(*args)
else:raise ValueError(action)
