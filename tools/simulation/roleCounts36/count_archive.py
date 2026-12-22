"""Append one explicitly counted projection and verify the whole archive digest."""
from base64 import b64decode
from hashlib import sha256
from io import BytesIO
import json
import sys
from zipfile import ZipFile,ZipInfo,ZIP_DEFLATED

from signals import root,work,digest,read
from pool import original


def packed(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).encode()


def bundle(data,save):
    params=data['params']
    mode=data['mode']
    path=original(mode)
    target=work/(data['name']+'.zip')
    assert digest(path)==params['source']==params['backbone']==read(path.with_suffix('.json'))['sha256']
    assert params['projection']=='counted' and params['treatment']=='full'
    assert params['coefficients']==sha256(packed(data['binding'])).hexdigest()
    with ZipFile(path) as z:
        manifest=json.loads(z.read('manifest.json'))
        weights=z.read('weights')
    assert manifest['mode']==mode and manifest['dataset']==params['menu']
    for k in ('arm','seed','context','inputCondition'):
        assert manifest['simulation'][k]==params[k]
    assert 'binding' not in manifest and 'binding.weight' not in manifest['tensors']
    coords=data['binding']['coordinates']
    raw=b64decode(data['binding']['float32le'],validate=True)
    assert len(coords)>0 and len(raw)==4*len(coords)
    assert any(r==0 and s>=3 for _,_,r,s in coords)
    manifest['simulation']=params
    manifest['argumentOrder']='counted'
    manifest['binding']=coords
    manifest['tensors']['binding.weight']=dict(shape=[len(coords)],offset=len(weights))
    blob=BytesIO()
    with ZipFile(blob,'w') as z:
        for name,body in [('manifest.json',packed(manifest)),('weights',weights+raw)]:
            z.writestr(ZipInfo(name),body,compress_type=ZIP_DEFLATED,compresslevel=9)
    result=sha256(blob.getbuffer()).hexdigest()
    if 'sha256' in data:assert data['sha256']==result
    if save:
        with target.open('xb') as f:f.write(blob.getbuffer())
    assert digest(target)==result
    return result


if __name__=='__main__':
    mode=sys.argv[1]
    name=mode+'-roleCounts36-full.json'
    work.mkdir(parents=True,exist_ok=True)
    path=work/name
    restoring='--check' not in sys.argv
    if restoring:
        src=root/'models'/mode/'weights/candidates/roleCounts36'/name
        with path.open('xb') as f:f.write(src.read_bytes())
    print(name,bundle(read(path),restoring))
