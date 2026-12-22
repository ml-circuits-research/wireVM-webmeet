"""Rebuild a projected candidate without duplicating the original backbone."""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
import json
import sys
import zipfile

here=Path(__file__).resolve().parent
root=here.parents[2]
sys.path.insert(0,str(root/'models'))
from common.training.export import archive,packed

def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def parent(mode,seed):
    assert mode in ('wireVSS','toolVSS') and seed in (731,732,733)
    return root/'runs/web31'/f'{mode}-web31-input1-backward-{seed}.zip'


def assemble(data,path):
    params=data['params']
    src=parent(data['mode'],params['seed'])
    assert digest(src)==params['continued']
    assert params['projection'] in ('all','order','linked')
    with zipfile.ZipFile(src) as z:
        info=json.loads(z.read('manifest.json'))
        body=z.read('weights')
    assert info['mode']==data['mode'] and info['dataset']==params['menu']
    for k,v in info['simulation'].items():
        assert params[k]==v
    assert 'binding' not in info and 'binding.weight' not in info['tensors']
    coords=data['binding']['coordinates']
    vector=b64decode(data['binding']['float32le'],validate=True)
    assert len(vector)==4*len(coords)>0
    info['simulation']=params
    info['binding']=coords
    info['tensors']['binding.weight']=dict(offset=len(body),shape=[len(coords)])
    if params['projection']!='all':
        info['argumentOrder']=params['projection']
    assert not path.exists()
    archive(path,{'manifest.json':packed(info),'weights':body+vector})
    with zipfile.ZipFile(path) as z:
        assert z.read('weights')==body+vector and z.read('manifest.json')==packed(info)
    actual=digest(path)
    if 'sha256' in data:
        assert actual==data['sha256']
    return actual


if __name__=='__main__':
    folder=Path(sys.argv[1])
    folder.mkdir(exist_ok=True,parents=True)
    for src in map(Path,sys.argv[2:]):
        target=folder/src.name
        assemble(json.loads(src.read_bytes()),target.with_suffix('.zip'))
        with target.open('xb') as f:
            f.write(src.read_bytes())
