"""Preserve the frozen parent bytes. Rebuild each candidate from a checksummed delta."""
from pathlib import Path
import hashlib
import json
import sys
import zipfile

ROOT=Path(__file__).resolve().parents[3]
AUDIT=ROOT/'tests/lineage/simulation/profile31'
OUT=ROOT/'runs/profile31'
digest=lambda b: hashlib.sha256(b).hexdigest()
compact=lambda obj:json.dumps(obj,separators=(',',':')).encode()


def source(mode):
    suffix='copied' if mode=='wireVSS' else 'sum'
    path=ROOT/'models'/mode/'weights/candidates/interleaved-v1'/(mode+'-interleaved-'+suffix+'.zip')
    assert digest(path.read_bytes())==json.loads(path.with_suffix('.json').read_bytes())['sha256']
    return path


def write(path,parts):
    path.parent.mkdir(exist_ok=True,parents=True)
    with zipfile.ZipFile(path,'x') as z:
        for key,content in parts.items():
            z.writestr(zipfile.ZipInfo(key),content,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)


def parts(delta):
    with zipfile.ZipFile(delta) as z:
        manifest=z.read('manifest.json')
        meta=json.loads(manifest)
        changes=json.loads(z.read('changes.json'))
        parent=source(meta['mode'])
        assert digest(parent.read_bytes())==meta['simulation']['source']
        with zipfile.ZipFile(parent) as original:
            body=bytearray(original.read('weights'))
        for k,n in changes.items():
            at=meta['tensors'][k]['offset']
            replacement=z.read(k)
            assert len(replacement)==n and at<=len(body)
            body[at:at+n]=replacement
    return {'manifest.json':manifest,'weights':body}


def save(name,meta,learned):
    from common.training.export import pack_weights
    from tempfile import TemporaryDirectory
    path=OUT/(name+'.zip')
    delta=AUDIT/'delta'/(name+'.zip')
    parent=source(meta['mode'])
    with zipfile.ZipFile(parent) as z:
        orig=json.loads(z.read('manifest.json'))
        body=bytearray(z.read('weights'))
    with TemporaryDirectory() as d:
        extra=Path(d)/'extra.zip'
        pack_weights(extra,learned,dict(mode=meta['mode'],dataset=orig['dataset']))
        with zipfile.ZipFile(extra) as z:
            table=json.loads(z.read('manifest.json'))['tensors']
            extra_body=z.read('weights')
    changed={}
    for key,value in table.items():
        shape=value['shape']
        length=shape[0]*(4+(shape[1] if len(shape)==2 else 0))
        changed[key]=extra_body[value['offset']:value['offset']+length]
        if key=='current.weight':
            assert key not in orig['tensors']
            orig['tensors'][key]={'offset':len(body),'shape':shape}
        at=orig['tensors'][key]['offset']
        assert orig['tensors'][key]['shape']==shape
        body[at:at+length]=changed[key]
    orig.update(simulation=meta,inputProjection='values')
    manifest=compact(orig)
    files={'manifest.json':manifest,'weights':body}
    write(delta,{'manifest.json':manifest,'changes.json':compact({k:len(v) for k,v in changed.items()}),**changed})
    assert parts(delta)==files
    write(path,files)
    return {'sha256':digest(path.read_bytes()),'delta':digest(delta.read_bytes()),'model':name,'params':meta}


if __name__=='__main__':
    files=sorted((AUDIT/'delta').glob((sys.argv[1]+'-' if len(sys.argv)>1 else '')+'*.zip'))
    assert len(files)==(12 if len(sys.argv)>1 else 24)
    for file in files:
        summary=json.loads((AUDIT/(file.stem+'.json')).read_bytes())
        assert digest(file.read_bytes())==summary['delta']
        path=OUT/file.name
        rebuilt=parts(file)
        if not path.exists():
            write(path,rebuilt)
        with zipfile.ZipFile(path) as z:
            assert all(z.read(k)==v for k,v in rebuilt.items())
        assert digest(path.read_bytes())==summary['sha256']
        print(file.stem,summary['sha256'])
