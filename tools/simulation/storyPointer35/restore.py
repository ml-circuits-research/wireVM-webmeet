"""Recreate a compact projection or prove checksum equality in memory."""
from base64 import b64decode
from io import BytesIO
from hashlib import sha256
import sys
import json
import zipfile

from pool import root,here,work,read,digest,original
sys.path.insert(0,str(here.parent/'transfer32'))
from attach import attach,packed


def reconstruct(mode,arm):
    key=f'{mode}-storyPointer35-{arm}'
    src=original(mode)
    path=work/(key+'.json')
    saved=root/'models'/mode/'weights/candidates/storyPointer35'/(key+'.json')
    target=path.with_suffix('.zip')
    if '--check' not in sys.argv:
        cfg=read(saved)
        work.mkdir(exist_ok=True,parents=True)
        attach(src,cfg,cfg['binding'],target)
        with path.open('xb') as f:f.write(saved.read_bytes())
    cfg=read(path)
    assert cfg['name']==key and cfg['params']['source']==digest(src)
    with zipfile.ZipFile(src) as z:
        info=json.loads(z.read('manifest.json'))
        body=z.read('weights')
    coords=cfg['binding']['coordinates']
    info['simulation']=cfg['params']
    info['binding']=coords
    info['tensors']['binding.weight']=dict(offset=len(body),shape=[len(coords)])
    info['argumentOrder']='linked'
    values=b64decode(cfg['binding']['float32le'],validate=True)
    assert len(values)==4*len(coords)
    with BytesIO() as buffer:
        with zipfile.ZipFile(buffer,'w') as z:
            for name,blob in [('manifest.json',packed(info)),('weights',body+values)]:
                z.writestr(zipfile.ZipInfo(name),blob,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        assert sha256(buffer.getbuffer()).hexdigest()==cfg['sha256']==digest(target)
    print(key,cfg['sha256'])


if __name__=='__main__':
    for arm in ('full','repeat'):reconstruct(sys.argv[1],arm)
