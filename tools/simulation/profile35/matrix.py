"""Store the new tensor independently from the operation head and verify the emitted archive."""
import io
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import zipfile

BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'profile33'))
import delta33 as codec
from delta33 import ROOT,compact,digest,parent,write
OUT=ROOT/'runs/profile35'
AUDIT=ROOT/'tests/lineage/simulation/profile35'


def assemble(cfg,head,world):
    original=codec.reconstruct(cfg,head)
    manifest=json.loads(original['manifest.json'])
    assert manifest['dataset']==cfg['menu']
    assert 'worldOperationInput' not in manifest and 'worldOps.weight' not in manifest['tensors']
    body=original['weights']
    n,d=cfg['shape']
    assert len(world)==n*(4+d) and d==manifest['tensors']['op.bias']['shape'][0]
    assert len(body)%4==0
    manifest['tensors']['worldOps.weight']=dict(offset=len(body),shape=[n,d])
    manifest['worldOperationInput']='class-presence-v1'
    return {'manifest.json':compact(manifest),'weights':body+world+bytes(-len(world)%4)}


def save(cfg,layer,matrix,name):
    import numpy as np
    from common.training.export import pack_weights
    with TemporaryDirectory() as path:
        f=Path(path)/'op.zip'
        pack_weights(f,{'op.'+k:v for k,v in layer.state_dict().items()},
                     dict(mode=cfg['mode'],dataset=cfg['menu']))
        with zipfile.ZipFile(f) as z:
            table=json.loads(z.read('manifest.json'))['tensors']
            op=z.read('weights')
    head={}
    for key,e in table.items():
        n,*d=e['shape']
        at=e['offset']
        head[key]=op[at:at+n*(4+sum(d))]
    # Same per-row scale as the ordinary VSS exporter. The output width may be odd.
    values=matrix.detach().numpy()
    assert np.isfinite(values).all() and list(values.shape)==cfg['shape']
    scales=np.maximum(abs(values).max(axis=1,keepdims=True),1e-12)/127
    q=np.rint(values/scales).clip(-127,127).astype('i1')
    world=scales.astype('<f4').tobytes()+q.tobytes()
    delta=AUDIT/'delta'/(name+'.zip')
    write(delta,head)
    file=AUDIT/'world'/(name+'.bin')
    file.parent.mkdir(exist_ok=True)
    with file.open('xb') as f:f.write(world)
    target=OUT/(name+'.zip')
    write(target,assemble(cfg,head,world))
    return dict(name=name,params=cfg,delta=digest(delta.read_bytes()),world=digest(world),
                sha256=digest(target.read_bytes()))


def verify(name):
    record=json.loads((AUDIT/(name+'.json')).read_bytes())
    path=AUDIT/'delta'/(name+'.zip')
    assert digest(path.read_bytes())==record['delta']
    world=(AUDIT/'world'/(name+'.bin')).read_bytes()
    assert digest(world)==record['world']
    with zipfile.ZipFile(path) as z:head={k:z.read(k) for k in z.namelist()}
    content=assemble(record['params'],head,world)
    check=io.BytesIO()
    with zipfile.ZipFile(check,'w') as z:
        for k,v in content.items():
            z.writestr(zipfile.ZipInfo(k),v,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    assert digest(check.getvalue())==record['sha256']
    target=OUT/(name+'.zip')
    if not target.exists():write(target,content)
    assert digest(target.read_bytes())==record['sha256']
    print(name,record['sha256'],flush=True)


if __name__=='__main__':
    files=sorted((AUDIT/'delta').glob('*.zip'))
    assert len(files)==6
    for file in files:verify(file.stem)
