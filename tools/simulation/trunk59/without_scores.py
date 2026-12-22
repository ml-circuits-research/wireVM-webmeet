"""Review 72. Verify the exact archived pre-calibration weights and offer them for replay."""
import json
import shutil
import struct
import sys
from pathlib import Path
from zipfile import ZipFile
from hashlib import sha256
root=Path(__file__).resolve().parents[3]
here=root/'tests/lineage/simulation/plain72'
here.mkdir(exist_ok=True)
parent=here.parent/'compose71'
base=root/'models/wireVSS/weights/candidates/mass38'
full=base/'wireVSS-mass38-compose71-731.zip'
pure=base/'wireVSS-mass38-plain72-731.zip'
digest=lambda p:sha256(p.read_bytes()).hexdigest()
read=lambda p:json.loads(p.read_bytes())
def persist(path,value):
    if not path.exists():
        with path.open('x') as f:json.dump(value,f,indent=2);f.write('\n')
    assert read(path)==value

record=read(full.with_suffix('.json'))
spec=read(parent/'schedule.json')
assert record['sha256']==digest(full)==read(parent/'audit.json')['archives']['wireVSS']['archive']
if not pure.exists():
    source=root/'runs/compose71/wireVSS-mass38-compose71-731-joint.zip'
    meta=read(source.with_suffix('.json'))
    assert digest(source)==meta['sha256']==record['params']['source']
    assert meta['params']==record['params']['joint']
    assert meta['coverage']==record['coverage']
    shutil.copyfile(source,pure)
    persist(pure.with_suffix('.json'),dict(meta,name=pure.stem,origin=meta['name']))
info=read(pure.with_suffix('.json'))
assert info['params']==record['params']['joint']
assert info['params']['relabel']==digest(parent/'schedule.json')
assert info['coverage']==record['coverage']
assert info['ops']==spec['operations']
assert info['sha256']==digest(pure)==record['params']['source']
with ZipFile(full) as a, ZipFile(pure) as b:
    x=json.loads(a.read('manifest.json'))
    y=json.loads(b.read('manifest.json'))
    xa=a.read('weights')
    ya=b.read('weights')
    assert x['inputProjection']=='pointer' and 'inputProjection' not in y
    assert y['simulation']==info['params']
    assert y['mode']==x['mode']=='wireVSS'
    assert x['tensors'].keys()-y['tensors'].keys()=={'current.weight','gain.weight'}
    assert all(v==x['tensors'][k] for k,v in y['tensors'].items())
    assert ya==xa[:len(ya)] and x['tensors']['current.weight']['offset']==len(ya)
    g=x['tensors']['gain.weight']
    gains=struct.unpack_from('<'+'f'*g['shape'][0],xa,g['offset'])
    slots={str(i):v for i,v in enumerate(gains) if v}
    assert list(map(int,slots))==record['params']['scoreSlots']
    assert len(slots)==2
    proof=dict(archive=digest(pure),parent=digest(full),actualTrainingParent=y['simulation']['source'],
        sharedBytes=len(ya),sharedSha256=sha256(ya).hexdigest(),sharedTensors=len(y['tensors']),
        decisions=sum(info['ops'].values()),disabledGains=slots,totalGains=len(gains),
        nextToProfileCalibration=full.stat().st_size,archiveBytes=pure.stat().st_size)
persist(here/'audit.json',dict(archives={'wireVSS':proof},schedule=digest(parent/'schedule.json')))
print(proof)
if '--link-run' in sys.argv:
    for path in [pure,pure.with_suffix('.json')]:
        dest=root/'runs/mass38'/path.name
        if not dest.exists():dest.hardlink_to(path)
        assert digest(dest)==digest(path)
