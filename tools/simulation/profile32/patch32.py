"""Replace only the quantized operation layer. The base is always a profile31 directions fit."""
import io
import json
from pathlib import Path
import sys
import zipfile

BASE = Path(__file__).resolve().parents[1] / 'profile31'
sys.path.insert(0, str(BASE))
from archive import ROOT, AUDIT as LEDGER, OUT as PARENTS, compact, digest, parts, write

AUDIT = ROOT/'tests/lineage/simulation/profile32'
OUTPUT = ROOT/'runs/profile32'


def original(name):
    summary = json.loads((LEDGER/(name+'.json')).read_bytes())
    assert summary['params']['fit']=='directions'
    d = LEDGER/'delta'/(name+'.zip')
    assert digest(d.read_bytes())==summary['delta']
    return parts(d), summary


def recover(path):
    with zipfile.ZipFile(path) as z:
        changes = json.loads(z.read('changes.json'))
        assert set(changes)=={'op.weight','op.bias'}
        manifest = z.read('manifest.json')
        meta = json.loads(manifest)
        info = meta['simulation']
        source,summary = original(info['parent'])
        assert info['source']==summary['sha256']
        assert json.loads(source['manifest.json'])['tensors']==meta['tensors']
        body = bytearray(source['weights'])
        for key,length in changes.items():
            replacement = z.read(key)
            entry = meta['tensors'][key]
            offset = entry['offset']
            n,*shape = entry['shape']
            assert n*(4+sum(shape))==length==len(replacement)
            body[offset:offset+length] = replacement
    return {'manifest.json':manifest,'weights':body}


def save(name, info, layer):
    from common.training.export import pack_weights
    parent = info['parent']
    source, summary = original(parent)
    assert info['source']==summary['sha256']
    metadata = json.loads(source['manifest.json'])
    metadata.update(simulation=info)
    body = bytearray(source['weights'])
    # Use the same quantizer as the released policies.
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as tmp:
        file = Path(tmp)/'op.zip'
        weights = {'op.'+k:t.detach() for k,t in layer.state_dict().items()}
        pack_weights(file,weights,dict(mode=info['mode'],dataset=metadata['dataset']))
        with zipfile.ZipFile(file) as z:
            specs = json.loads(z.read('manifest.json'))['tensors']
            packed = z.read('weights')
    changed = {}
    for key, entry in specs.items():
        assert entry['shape']==metadata['tensors'][key]['shape']
        offset = entry['offset']
        n,*shape = entry['shape']
        size = n*(4+sum(shape))
        block = changed[key] = packed[offset:offset+size]
        start = metadata['tensors'][key]['offset']
        body[start:start+size]=block
    delta = AUDIT/'delta'/(name+'.zip')
    manifest = compact(metadata)
    write(delta,{'manifest.json':manifest,'changes.json':compact({k:len(v) for k,v in changed.items()}),**changed})
    files = {'manifest.json':manifest, 'weights':body}
    assert recover(delta)==files
    out = OUTPUT/(name+'.zip')
    write(out,files)
    return dict(name=name,params=info,sha256=digest(out.read_bytes()),delta=digest(delta.read_bytes()))


def verify():
    files = sorted((AUDIT/'delta').glob('*.zip'))
    assert len(files)==18
    for path in files:
        summary = json.loads((AUDIT/(path.stem+'.json')).read_bytes())
        assert digest(path.read_bytes())==summary['delta']
        content = recover(path)
        check = io.BytesIO()
        with zipfile.ZipFile(check,'w') as z:
            for k,v in content.items():
                z.writestr(zipfile.ZipInfo(k),v,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
        assert digest(check.getvalue())==summary['sha256']
        out = OUTPUT/path.name
        if not out.exists():
            write(out,content)
        assert digest(out.read_bytes())==summary['sha256']
        print(path.stem,summary['sha256'])


if __name__=='__main__':
    verify()
