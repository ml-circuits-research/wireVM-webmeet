"""Keep profile33 operation patches independent of the frozen fit31 pointer tensors."""
from pathlib import Path
import io
import json
import sys
import tempfile
import zipfile
BASE=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(BASE/'profile31'))
from archive import ROOT,digest,compact,write

AUDIT=ROOT/'tests/lineage/simulation/profile33'
OUT=ROOT/'runs/profile33'


def parent(mode,seed):
    name=f'{mode}-input1-contrast-{seed}'
    cfg=json.loads((ROOT/'models'/mode/'weights/candidates/fit31'/(name+'.json')).read_bytes())
    path=ROOT/'runs/fit31'/(name+'.zip')
    assert digest(path.read_bytes())==cfg['sha256']
    return path


def reconstruct(cfg,patch):
    source=parent(cfg['mode'],cfg['seed'])
    assert cfg['source']==digest(source.read_bytes())
    with zipfile.ZipFile(source) as z:
        meta=json.loads(z.read('manifest.json'))
        body=bytearray(z.read('weights'))
    assert meta['simulation']['inputCondition']=='input1' and meta['binding']
    assert set(patch)=={'op.bias','op.weight'}
    for k,b in patch.items():
        t=meta['tensors'][k]
        pos=t['offset']
        n,*shape=t['shape']
        assert len(b)==n*(4+sum(shape))
        body[pos:pos+len(b)]=b
    meta['simulation']=cfg
    return {'manifest.json':compact(meta),'weights':body}


def save(cfg,head,name):
    from common.training.export import pack_weights
    with tempfile.TemporaryDirectory() as folder:
        path=Path(folder)/'op.zip'
        pack_weights(path,{'op.'+k:v for k,v in head.state_dict().items()},
                     dict(mode=cfg['mode'],dataset=cfg['menu']))
        with zipfile.ZipFile(path) as z:
            table=json.loads(z.read('manifest.json'))['tensors']
            raw=z.read('weights')
    patch={}
    for key,entry in table.items():
        start=entry['offset']
        n,*shape=entry['shape']
        patch[key]=raw[start:start+n*(4+sum(shape))]
    delta=AUDIT/'delta'/(name+'.zip')
    write(delta,patch)
    output=OUT/(name+'.zip')
    write(output,reconstruct(cfg,patch))
    return dict(name=name,params=cfg,sha256=digest(output.read_bytes()),delta=digest(delta.read_bytes()))


if __name__=='__main__':
    files=sorted((AUDIT/'delta').glob('*.zip'))
    assert len(files)==12
    for path in files:
        summary=json.loads((AUDIT/(path.stem+'.json')).read_bytes())
        assert digest(path.read_bytes())==summary['delta']
        with zipfile.ZipFile(path) as z:
            content=reconstruct(summary['params'],{k:z.read(k) for k in z.namelist()})
        buf=io.BytesIO()
        with zipfile.ZipFile(buf,'w') as z:
            for key,value in content.items():
                z.writestr(zipfile.ZipInfo(key),value,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        assert digest(buf.getvalue())==summary['sha256']
        output=OUT/path.name
        if not output.exists():write(output,content)
        assert digest(output.read_bytes())==summary['sha256']
        print(summary['name'],summary['sha256'])
