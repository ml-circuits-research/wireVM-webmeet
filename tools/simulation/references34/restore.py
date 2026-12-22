"""Offline reviewer restoration with the standard Python library."""
from base64 import b64decode
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import sys
from zipfile import ZipFile

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from references32.delta import read, sha, recover, zip_bytes, root

work = root/'runs/references34'
ledger = root/'tests/lineage/simulation/references34'


def rebuild(mode, allocation, seed, projection='contrast'):
    assert mode in ('toolVSS','wireVSS') and allocation in ('repeat','explicit')
    assert seed in ('731','732','733') and projection in ('contrast','random')
    original = f'{mode}-input4-references32-full-{seed}'
    directory = ledger/allocation
    parent = read(directory/'parents'/f'{original}.json')
    patch = directory/'parents/delta'/f'{original}.zip'
    assert sha(patch) == parent['delta']
    archive = recover(patch)
    assert sha256(archive).hexdigest() == parent['sha256']
    with ZipFile(BytesIO(archive)) as z:
        info = json.loads(z.read('manifest.json'))
        weights = z.read('weights')
    assert info['simulation'] == parent['params'] and parent['params']['allocation'] == allocation
    file = directory/f'{mode}-input4-{projection}-{seed}.json'
    data = read(file)
    cfg = data['params']
    assert data['mode'] == mode and info['dataset'] == cfg['menu']
    assert cfg['study'] == 'references34' and cfg['supervision'] == 'full'
    assert cfg['seed'] == int(seed) and cfg['allocation'] == allocation and cfg['projection'] == projection
    assert cfg['parentSchedule'] == parent['params']['schedule'] and cfg['source'] == parent['sha256']
    assert 'argumentOrder' not in info and 'binding' not in info
    tensor = b64decode(data['binding']['float32le'],validate=True)
    keys = data['binding']['coordinates']
    assert len(tensor) == 4*len(keys)
    info['tensors']['binding.weight'] = dict(offset=len(weights),shape=[len(keys)])
    info.update(simulation=cfg,binding=keys)
    manifest = json.dumps(info,ensure_ascii=False,separators=(',',':')).encode()
    result = zip_bytes(manifest,'weights',weights + tensor)
    assert sha256(result).hexdigest() == data['sha256']
    return result,file


def restore(mode, allocation, seed):
    result,file = rebuild(mode,allocation,seed)
    summary = work/allocation/file.name
    summary.parent.mkdir(exist_ok=True,parents=True)
    for path,content in ((summary,file.read_bytes()),(summary.with_suffix('.zip'),result)):
        if not path.exists():
            with path.open('xb') as f:
                f.write(content)
        assert path.read_bytes() == content
    print(summary.with_suffix('.zip').relative_to(root),sha256(result).hexdigest())


if __name__ == '__main__':
    if sys.argv[1:] == ['--all']:
        for m in ('wireVSS','toolVSS'):
            for a in ('repeat','explicit'):
                for s in ('731','732','733'):
                    restore(m,a,s)
    else:
        restore(*sys.argv[1:])
