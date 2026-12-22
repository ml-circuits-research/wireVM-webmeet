"""Restore the measured Balanced policies independently of Deflate implementation and zip metadata."""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile,ZIP_DEFLATED,ZIP_STORED,ZipInfo
import json,sys,zlib
root=Path(__file__).resolve().parents[3]
audit=root/'tests/lineage/simulation/balanced34'
pins=audit/'contents.json'
read=lambda f:json.loads(f.read_bytes())
sha=lambda b:sha256(b).hexdigest()
encode=lambda a:json.dumps(a,ensure_ascii=False,separators=(',',':')).encode()

def contents(buf):
    with ZipFile(BytesIO(buf)) as z:
        assert sorted(z.namelist())==['manifest.json','weights']
        return {name:sha(z.read(name)) for name in z.namelist()}

def pin():
    result={}
    for p in sorted((root/'runs/balanced34').glob('*-balanced34-*-*-73?.zip')):
        record=read(audit/p.with_suffix('.json').name)
        b=p.read_bytes()
        assert record['name']==p.stem and sha(b)==record['sha256']
        result[p.stem]=dict(originalZip=sha(b),members=contents(b))
    assert len(result)==24
    with pins.open('x') as f:json.dump(result,f,indent=2);f.write('\n')

def rebuild(key,compression=ZIP_DEFLATED):
    signed=read(pins)[key]
    final=read(audit/(key+'.json'))
    assert final['name']==key and final['sha256']==signed['originalZip']
    mode=final['mode']
    model=root/'models'/mode/'weights/candidates'
    stage=final['source']
    orig=read(audit/(stage+'.json'))
    assert final['params']['continued']==orig['sha256']
    suffix={'toolVSS':'sum','wireVSS':'copied'}[mode]
    parent=model/f'exchanges-v1/{mode}-input1-{suffix}.zip'
    assert sha(parent.read_bytes())==orig['params']['source']
    with ZipFile(parent) as z:base=z.read('weights')
    delta=zlib.decompress((audit/(stage+'.diff')).read_bytes())
    p=4+int.from_bytes(delta[:4],'little')
    m=json.loads(delta[4:p])
    assert m['simulation']==orig['params'] and len(delta)-p==len(base)
    weights=(int.from_bytes(base,'little')^int.from_bytes(delta[p:],'little')).to_bytes(len(base),'little')
    assert sha(weights)==final['unchanged']
    kind={'existing':'transfer32','expanded':'balancedPointer34'}[final['params']['pointer']]
    source=model/kind/final['clean']
    assert sha(source.read_bytes())==final['params']['projectionFile']
    head=read(source)
    assert head['sha256']==final['params']['projectionArchive']
    assert head['params']['menu']==m['dataset'] and head['mode']==mode
    values=b64decode(head['binding']['float32le'],validate=True)
    assert sha(values)==final['argument']
    m['binding']=head['binding']['coordinates']
    assert len(m['binding'])*4==len(values)
    assert m['tensors']['binding.weight']['offset']==len(weights)
    m['tensors']['binding.weight']['shape']=[len(m['binding'])]
    m['argumentOrder']='linked'
    m['simulation']=final['params']
    buf=BytesIO()
    with ZipFile(buf,'w') as z:
        for name,value in [('manifest.json',encode(m)),('weights',weights+values)]:
            assert sha(value)==signed['members'][name]
            z.writestr(ZipInfo(name),value,compress_type=compression,compresslevel=9 if compression==ZIP_DEFLATED else None)
    b=buf.getvalue()
    assert contents(b)==signed['members']
    return b

def restore(key):
    target=root/'runs/balanced34'/(key+'.zip')
    target.parent.mkdir(parents=True,exist_ok=True)
    if not target.exists():
        with target.open('xb') as f:f.write(rebuild(key))
    b=target.read_bytes()
    assert contents(b)==read(pins)[key]['members']
    print(target,'local ZIP',sha(b),'verified members',contents(b))
if __name__=='__main__':
    if not __debug__:raise RuntimeError('Verification requires Python assertions')
    if sys.argv[1:]==['--pin']:pin()
    elif sys.argv[1:]==['--check']:
        for key in read(pins):
            a,b=rebuild(key),rebuild(key,ZIP_STORED)
            assert sha(a)!=sha(b) and contents(a)==contents(b)
            print(key,'ok')
    else:
        for key in sys.argv[1:]:
            assert key in read(pins)
            restore(key)
