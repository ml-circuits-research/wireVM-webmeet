"""Assemble one explicitly trained VSS policy, without altering the continuation."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED
from base64 import b64decode
from io import BytesIO
import json,sys
root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation/transfer33'
work=root/'runs/transfer33'
read=lambda f:json.loads(f.read_bytes())
digest=lambda d:sha256(d).hexdigest()
def save(path,b):
    if path.exists():
        assert path.read_bytes()==b,path
    else:
        path.parent.mkdir(exist_ok=True,parents=True)
        with path.open('xb') as f:f.write(b)
def build(mode,study,seed):
    assert mode in ('toolVSS','wireVSS') and study in ('order32','order33') and seed in (731,732,733)
    arm='scene' if study=='order32' else 'request'
    source=f'{mode}-{study}-{arm}-{seed}'
    zipfile=root/f'runs/{study}/{source}.zip'
    prior=read(zipfile.with_suffix('.json'))
    assert digest(zipfile.read_bytes())==prior['sha256']
    modeldir=root/'models'/mode/'weights/candidates'
    key=mode+'-transfer32-expanded-linked.json'
    path=modeldir/'transfer32'/key
    if not path.exists():path=root/'runs/transfer32'/key
    parity_name=f'{mode}-expanded.parity.json'
    check=root/'tests/lineage/simulation/transfer32'/parity_name
    if not check.exists():
        check=root/'runs/transfer32'/parity_name
        import time
        for _ in range(90):
            if check.exists():break
            time.sleep(2)
    head=read(path)
    assert head['params']['source']==prior['params']['source']
    parity=read(check)
    record=next(r for r in parity if r['name']==head['name'])
    assert record['sha256']==head['sha256'] and record['maxError']<1e-8
    old=read(modeldir/f'fit31/{mode}-input1-contrast-{seed}.json')
    assert prior['params']['projectionArchive']==old['sha256']
    assert head['mode']==mode
    with ZipFile(zipfile) as z:
        m=json.loads(z.read('manifest.json'))
        weights=z.read('weights')
    meta=m['simulation']
    assert meta==prior['params'] and meta['seed']==seed and meta['inputCondition']=='input1'
    assert meta['arm']=='frozen' and m['mode']==mode and meta['menu']==m['dataset']
    p=head['params']
    assert p['tranche']=='expanded' and p['projection']=='linked' and p['menu']==m['dataset']
    tensor=m['tensors']['binding.weight']
    cut=tensor['offset']
    assert weights[cut:]==b64decode(old['binding']['float32le'],validate=True)
    assert m['binding']==old['binding']['coordinates'] and 'argumentOrder' not in m
    m['binding']=head['binding']['coordinates']
    vector=b64decode(head['binding']['float32le'],validate=True)
    assert len(vector)==4*len(m['binding'])>0
    tensor['shape']=[len(m['binding'])]
    m['argumentOrder']='linked'
    meta.update(projection='linked',contrastArchive=old['sha256'],projectionFile=digest(path.read_bytes()),
                projectionArchive=head['sha256'],continued=prior['sha256'])
    name=f'{mode}-transfer33-{study}-{seed}'
    blob=BytesIO()
    with ZipFile(blob,'w') as z:
        for k,v in [('manifest.json',json.dumps(m,ensure_ascii=False,separators=(',',':')).encode()),('weights',weights[:cut]+vector)]:
            z.writestr(ZipInfo(k),v,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(blob) as z:
        assert z.read('weights')[:cut]==weights[:cut] and z.read('weights')[cut:]==vector
        assert json.loads(z.read('manifest.json'))==m
    data=dict(name=name,mode=mode,params=meta,source=source,clean=key,unchanged=digest(weights[:cut]),
              argument=digest(vector),sha256=digest(blob.getvalue()))
    metadata=(json.dumps(data,indent=2)+'\n').encode()
    save(audit/(name+'.json'),metadata)
    save(work/(name+'.json'),metadata)
    save(work/(name+'.zip'),blob.getvalue())
    print(name,data['sha256'])
if __name__=='__main__':build(sys.argv[1],sys.argv[2],int(sys.argv[3]))
