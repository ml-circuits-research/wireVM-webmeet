"""Reconstruct the exact inference archive without GPU code or a refit."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[3]
ledger = root/'tests/lineage/simulation/references32'
work = root/'runs/references32'


def read(path):
    return json.loads(path.read_bytes())


def sha(path):
    return sha256(path.read_bytes()).hexdigest()


def parent(mode):
    suffix = {'toolVSS':'sum','wireVSS':'copied'}[mode]
    p = root/f'models/{mode}/weights/candidates/exchanges-v1/{mode}-input4-{suffix}.zip'
    assert sha(p) == read(p.with_suffix('.json'))['sha256']
    return p


def zip_bytes(manifest, key, body):
    buf = BytesIO()
    with ZipFile(buf,'w') as z:
        for k, v in (('manifest.json',manifest), (key,body)):
            z.writestr(ZipInfo(k),v,compress_type=ZIP_DEFLATED,compresslevel=9)
    return buf.getvalue()


def difference(left, right):
    assert len(left) == len(right)
    return (int.from_bytes(left,'little') ^ int.from_bytes(right,'little')).to_bytes(len(left),'little')


def recover(path):
    with ZipFile(path) as z:
        manifest = z.read('manifest.json')
        spec = json.loads(manifest)
        p = parent(spec['mode'])
        assert sha(p) == spec['simulation']['source']
        with ZipFile(p) as src:
            assert json.loads(src.read('manifest.json'))['tensors'] == spec['tensors']
            weights = difference(src.read('weights'),z.read('xor'))
    return zip_bytes(manifest, 'weights', weights)


def save(path, target):
    with ZipFile(path) as z:
        manifest = z.read('manifest.json')
        with ZipFile(parent(json.loads(manifest)['mode'])) as src:
            delta = difference(src.read('weights'), z.read('weights'))
    target.parent.mkdir(exist_ok=True,parents=True)
    with target.open('xb') as f:
        f.write(zip_bytes(manifest,'xor',delta))
    assert recover(target) == path.read_bytes()
    return sha(target)


if __name__ == '__main__':
    work.mkdir(exist_ok=True,parents=True)
    patches = sorted((ledger/'delta').glob('*.zip'))
    assert len(patches) == 12
    for patch in patches:
        result = read(ledger/f'{patch.stem}.json')
        assert sha(patch) == result['delta']
        body = recover(patch)
        assert sha256(body).hexdigest() == result['sha256']
        out = work/patch.name
        if not out.exists():
            with out.open('xb') as f:
                f.write(body)
        assert sha(out) == result['sha256']
        print(out.name, result['sha256'])
