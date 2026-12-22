"""Publish only a cumulative archive with both learned score slots and the pinned joint parent."""
from pathlib import Path
import json,hashlib,sys,zipfile,os
root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation/trunk59'
read=lambda p:json.loads(p.read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
schedule=audit/'schedule.json'
mode=sys.argv[1]
assert mode in ('wireVSS','toolVSS')
name=mode+'-mass38-trunk59-731'
src=root/'runs/mass38'/(name+'.zip')
joint=root/'runs/trunk59'/(name+'-joint.zip')
log=read(src.with_suffix('.json'))
params=log['params']
assert params['parent']==params['joint']['source']==read(schedule)['parents'][mode]
assert params['source']==sha(joint)==read(joint.with_suffix('.json'))['sha256']
assert params['relabel']==sha(schedule)
assert sha(src)==log['sha256']
assert log['ops']==read(schedule)['operations']
assert params['inputProjection']=='pointer' and params['nominalSpans'] and len(params['scoreSlots'])==2
assert set(log['log']['gains'])=={'tool.profile-infer','tool.profile-observe'}
with zipfile.ZipFile(src) as z:
    info=json.loads(z.read('manifest.json'))
    assert info['simulation']==params and info['mode']==mode
    assert all(k in info['tensors'] for k in ['current.weight','gain.weight'])
dest=root/'models'/mode/'weights/candidates/mass38'
for f in [src,src.with_suffix('.json')]:
    if (dest/f.name).exists():assert sha(dest/f.name)==sha(f)
    else:os.link(f,dest/f.name)
print(name,sha(src))
