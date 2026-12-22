"""Rebuild a reviewer archive from the recorded deltas using only Python's standard library."""
from base64 import b64decode
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys
from zipfile import ZipFile

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from references32.delta import ledger as previous, root, read, sha, recover, zip_bytes


def reconstruct(mode, supervision, projection, seed):
    assert mode in ('toolVSS','wireVSS') and seed in ('731','732','733')
    assert supervision in ('follow','full') and projection in ('contrast','random')
    study = 'references33'
    key = f'{mode}-input4-{projection}-{seed}'
    src = previous.parent/study/supervision/f'{key}.json'
    record = read(src)
    params = record['params']
    assert record['mode'] == mode and params['study'] == study
    assert params['inputCondition'] == 'input4' and params['seed'] == int(seed)
    assert params['supervision'] == supervision and params['projection'] == projection
    name = f'{mode}-input4-references32-{supervision}-{seed}'
    audit = read(previous/f'{name}.json')
    patch = previous/'delta'/f'{name}.zip'
    assert sha(patch) == audit['delta']
    original = recover(patch)
    assert sha256(original).hexdigest() == audit['sha256'] == params['source']
    with ZipFile(BytesIO(original)) as parent:
        info = json.loads(parent.read('manifest.json'))
        base = parent.read('weights')
    assert info['simulation'] == audit['params'] and info['dataset'] == params['menu']
    assert 'argumentOrder' not in info and 'binding' not in info
    vector = b64decode(record['binding']['float32le'], validate=True)
    keys = record['binding']['coordinates']
    assert len(vector) == 4 * len(keys)
    info['tensors']['binding.weight'] = dict(offset=len(base),shape=[len(keys)])
    info.update(simulation=params,binding=keys)
    manifest = json.dumps(info,ensure_ascii=False,separators=(',',':')).encode()
    output = zip_bytes(manifest,'weights',base+vector)
    assert sha256(output).hexdigest() == record['sha256']
    return record,output,src


def restore(mode,supervision,projection,seed):
    record,body,src = reconstruct(mode,supervision,projection,seed)
    dst = root/'runs/references33'/supervision/src.name
    dst.parent.mkdir(exist_ok=True,parents=True)
    for path,content in ((dst,src.read_bytes()),(dst.with_suffix('.zip'),body)):
        if not path.exists():
            with path.open('xb') as f:
                f.write(content)
        assert path.read_bytes() == content, path
    print(dst.with_suffix('.zip').relative_to(root),record['sha256'])


if __name__ == '__main__':
    if sys.argv[1:] == ['--all']:
        for m in ('toolVSS','wireVSS'):
            for h in ('full','follow'):
                for p in ('contrast','random'):
                    for s in ('731','732','733'):
                        restore(m,h,p,s)
    else:
        restore(*sys.argv[1:])
