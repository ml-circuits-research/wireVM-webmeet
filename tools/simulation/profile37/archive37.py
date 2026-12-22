"""Append only the existing pointer projection and learned gain to the parent."""
import io
import json
from pathlib import Path
import sys
import zipfile

BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'profile31'))
from archive import ROOT,digest,compact,write

AUDIT=ROOT/'tests/lineage/simulation/profile37'
OUT=ROOT/'runs/profile37'


def parent(mode,seed):
    key=f'{mode}-domain-{seed}'
    source=ROOT/'runs/profile36'/(key+'.zip')
    record=json.loads((AUDIT.parent/'profile36'/(key+'.json')).read_bytes())
    assert digest(source.read_bytes())==record['sha256']
    return source


def reconstruct(config,delta):
    path=parent(config['mode'],config['seed'])
    assert digest(path.read_bytes())==config['source']
    with zipfile.ZipFile(path) as z:
        info=json.loads(z.read('manifest.json'))
        body=z.read('weights')
    assert 'inputProjection' not in info
    assert info['simulation']['inputCondition']=='input1'
    assert info['dataset']==config['menu']
    old=info['tensors'].copy()
    with zipfile.ZipFile(delta) as z:
        additions=json.loads(z.read('manifest.json'))
        chunk=z.read('weights')
    assert additions['mode']==config['mode'] and additions['dataset']==info['dataset']
    assert set(additions['tensors'])=={'current.weight','gain.weight'}
    assert additions['tensors']['current.weight']['shape']==[config['bins'],old['role.weight']['shape'][1]]
    assert additions['tensors']['gain.weight']['shape']==old['role.weight']['shape'][:1]
    for k,t in additions['tensors'].items():
        assert k not in old
        info['tensors'][k]=dict(shape=t['shape'],offset=len(body)+t['offset'])
    info.update(simulation=config,inputProjection='pointer')
    return {'manifest.json':compact(info),'weights':body+chunk}


def save(config,learned,name):
    from common.training.export import pack_weights
    path=AUDIT/'delta'/(name+'.zip')
    path.parent.mkdir(exist_ok=True)
    assert not path.exists()
    pack_weights(path,learned,dict(mode=config['mode'],dataset=config['menu']))
    out=OUT/(name+'.zip')
    write(out,reconstruct(config,path))
    return dict(name=name,params=config,sha256=digest(out.read_bytes()),delta=digest(path.read_bytes()))


def verify(name):
    record=json.loads((AUDIT/(name+'.json')).read_bytes())
    cfg=record['params']
    path=AUDIT/'delta'/(name+'.zip')
    assert digest(path.read_bytes())==record['delta']
    parts=reconstruct(cfg,path)
    buf=io.BytesIO()
    with zipfile.ZipFile(buf,'w') as z:
        for k,v in parts.items():z.writestr(zipfile.ZipInfo(k),v,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
    assert digest(buf.getvalue())==record['sha256']
    target=OUT/(name+'.zip')
    if not target.exists():write(target,parts)
    assert digest(target.read_bytes())==record['sha256']
    source=parent(cfg['mode'],cfg['seed'])
    with zipfile.ZipFile(source) as old,zipfile.ZipFile(target) as updated:
        before=json.loads(old.read('manifest.json'))
        after=json.loads(updated.read('manifest.json'))
        assert updated.read('weights').startswith(old.read('weights'))
        for k,v in before['tensors'].items():assert after['tensors'][k]==v
        assert after['inputProjection']=='pointer'
        for k,v in before.items():
            if k not in ('simulation','tensors'):assert after[k]==v
    print(name,record['sha256'],flush=True)


if __name__=='__main__':
    files=sorted((AUDIT/'delta').glob('*.zip'))
    assert len(files)==6
    for file in files:verify(file.stem)
