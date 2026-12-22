"""Check the trained archive against the unchanged joint control before comparison."""
from pathlib import Path
import hashlib
import json
import os
import zipfile
import numpy as np
root=Path(__file__).resolve().parents[3]
base=root/'models/wireVSS/weights/candidates/mass38'
before=base/'wireVSS-mass38-plain72-731.zip'
after=root/'runs/mass38/wireVSS-mass38-prefix73-731.zip'
read=lambda p:json.loads(p.read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
control=read(before.with_suffix('.json'))
paired=read(after.with_suffix('.json'))
assert sha(before)==control['sha256']
assert sha(after)==paired['sha256']
assert control['params']['relabel']==sha(root/'tests/lineage/simulation/compose71/schedule.json')
for k in ['ops','coverage','missing']:assert control[k]==paired[k]
assert paired['params']==dict(control['params'],corpus='mass38-prefix73',
           argumentContext='prefix',matchedControl=control['sha256'])
assert len(paired['log'])==len(control['log'])==3
assert all(e['decisions']==p['decisions'] for e,p in zip(paired['log'],control['log'],strict=True))
with zipfile.ZipFile(before) as b,zipfile.ZipFile(after) as a:
    old=json.loads(b.read('manifest.json'))
    new=json.loads(a.read('manifest.json'))
    assert new['mode']==old['mode']=='wireVSS'
    assert new['simulation']==paired['params'] and new['argumentContext']=='prefix'
    assert 'inputProjection' not in new
    extra=new['tensors'].keys()-old['tensors'].keys()
    assert extra=={'previous.weight','earlier.0.weight','earlier.1.weight'}
    for k,t in old['tensors'].items():assert new['tensors'][k]['shape']==t['shape']
    weights=a.read('weights')
    # The archive stores one float32 scale per row followed by signed int8
    # matrix entries. Only vectors are stored as plain float32.
    norms={}
    offset=0
    for k,t in new['tensors'].items():
        assert t['offset']==offset
        n=t['shape'][0]
        x=np.frombuffer(weights,dtype='<f4',offset=offset,count=n)
        offset+=4*n
        if len(t['shape'])==2:
            cols=t['shape'][1]
            q=np.frombuffer(weights,dtype='i1',offset=offset,count=n*cols)
            x=x[:,None]*q.reshape(n,cols)
            offset+=n*cols
        assert np.isfinite(x).all()
        if k in extra:
            assert np.count_nonzero(x)
            norms[k]=float(np.linalg.norm(x))
    assert offset==len(weights)
report=dict(control=sha(before),archive=sha(after),schedule=paired['params']['relabel'],
            minibatches=paired['params']['schedule'],norms=norms,
            decisions=sum(paired['ops'].values()),missing=paired['missing'])
path=root/'tests/lineage/simulation/prefix73/audit.json'
if not path.exists():
    with path.open('x') as f:json.dump(report,f,indent=2);f.write('\n')
assert read(path)==report
for p in (after,after.with_suffix('.json')):
    target=base/p.name
    if not target.exists():os.link(p,target)
    assert sha(target)==sha(p)
print(report)
