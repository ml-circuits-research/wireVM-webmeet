"""Attach one recorded numerical projection without changing any backbone parameter."""
from base64 import b64decode
from pathlib import Path
from hashlib import sha256
import sys
import zipfile
import json

here=Path(__file__).resolve().parent
root=here.parents[2]
work=root/'runs/transfer32'
ledger=root/'tests/lineage/simulation/transfer32'
sys.path.insert(0,str(root/'models'))
from common.training.export import archive,packed


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def emit(path,obj):
    with path.open('x') as f:
        json.dump(obj,f,indent=2)
        f.write('\n')


def original(mode):
    assert mode in ('toolVSS','wireVSS')
    suffix='sum' if mode=='toolVSS' else 'copied'
    return root/'models'/mode/'weights/candidates/exchanges-v1'/f'{mode}-input1-{suffix}.zip'


def attach(src,cfg,tensor,path):
    with zipfile.ZipFile(src) as z:
        info=json.loads(z.read('manifest.json'))
        original_bytes=z.read('weights')
    params=cfg['params']
    assert digest(src)==params['backbone']==read(src.with_suffix('.json'))['sha256']
    assert info['mode']==cfg['mode'] and info['dataset']==params['menu']
    for key in ('arm','inputCondition','context','seed'):
        assert info['simulation'][key]==params[key]
    assert 'binding' not in info and 'binding.weight' not in info['tensors']
    assert params['projection'] in ('all','linked')
    positions=tensor['coordinates']
    values=b64decode(tensor['float32le'],validate=True)
    assert len(values)==4*len(positions)>0
    assert params['coefficients']==sha256(packed(tensor)).hexdigest()
    info['simulation']=params
    info['binding']=positions
    info['tensors']['binding.weight']=dict(offset=len(original_bytes),shape=[len(positions)])
    if params['projection']=='linked':
        info['argumentOrder']='linked'
    assert not path.exists()
    archive(path,{'manifest.json':packed(info),'weights':original_bytes+values})
    with zipfile.ZipFile(path) as z:
        assert z.read('weights')==original_bytes+values
        assert z.read('manifest.json')==packed(info)
    actual=digest(path)
    if 'sha256' in cfg:
        assert actual==cfg['sha256']
    return actual


def build(data,out):
    mode=data['mode']
    src=original(mode)
    params=data['params']
    name=data['name']
    assert params['source']==digest(src)
    out.mkdir(exist_ok=True,parents=True)
    data['sha256']=attach(src,data,data['binding'],out/(name+'.zip'))
    recipe=out/(name+'.json')
    emit(recipe,data)
    for seed in (731,732,733):
        path=root/'runs/web31'/f'{mode}-web31-input1-backward-{seed}.zip'
        base=read(path.with_suffix('.json'))
        assert base['params']['source']==params['source']
        assert base['params']['corpus']=='backward' and base['params']['seed']==seed
        key=name+'-'+str(seed)
        extra=dict(params,seed=seed,backbone=digest(path),recipe=digest(recipe))
        cfg=dict(mode=mode,name=key,params=extra)
        prior=ledger/(key+'.json')
        if prior.exists():
            cfg['sha256']=read(prior)['sha256']
        cfg['sha256']=attach(path,cfg,data['binding'],out/(key+'.zip'))
        if prior.exists():
            assert read(prior)==cfg
        emit(out/(key+'.json'),cfg)


if __name__=='__main__':
    for path in map(Path,sys.argv[2:]):
        build(read(path),Path(sys.argv[1]))
