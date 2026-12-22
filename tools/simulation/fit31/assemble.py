"""Reconstitute each recorded candidate by appending its one learned tensor."""
from pathlib import Path
from hashlib import sha256
from base64 import b64decode
import sys
import json
import zipfile


root = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(root/'models'))
from common.training.export import archive, packed


def digest(file):
    return sha256(file.read_bytes()).hexdigest()


def parent(mode, condition):
    if mode not in ('toolVSS','wireVSS') or condition not in ('input1','input5','input4'):
        raise ValueError('Unregistered full-world parent')
    suffix = 'sum' if mode == 'toolVSS' else 'copied'
    return root/'models'/mode/'weights/candidates/exchanges-v1'/f'{mode}-{condition}-{suffix}.zip'


def assemble(data, target):
    params = data['params']
    mode = data['mode']
    source = parent(mode, params['inputCondition'])
    assert digest(source) == params['source'] == json.loads(source.with_suffix('.json').read_bytes())['sha256']
    vector = b64decode(data['binding']['float32le'], validate=True)
    keys = data['binding']['coordinates']
    assert len(vector) == 4 * len(keys)
    with zipfile.ZipFile(source) as z:
        manifest = json.loads(z.read('manifest.json'))
        weights = z.read('weights')
    assert manifest['mode'] == mode and manifest['dataset'] == params['menu']
    assert 'binding' not in manifest and 'binding.weight' not in manifest['tensors']
    manifest['tensors']['binding.weight'] = dict(offset=len(weights),shape=[len(keys)])
    manifest.update(simulation=params, binding=keys)
    assert not target.exists()
    archive(target, {'manifest.json':packed(manifest),'weights':weights+vector})
    actual = digest(target)
    if 'sha256' in data:
        assert data['sha256'] == actual, 'Unexpected checksum, verify toolchain versions'
    return actual


if __name__ == '__main__':
    dest = Path(sys.argv[1])
    dest.mkdir(parents=True,exist_ok=True)
    for filename in sys.argv[2:]:
        src = Path(filename)
        cfg = json.loads(src.read_bytes())
        target = dest / src.name
        assemble(cfg,target.with_suffix('.zip'))
        with target.open('xb') as f:
            f.write(src.read_bytes())
