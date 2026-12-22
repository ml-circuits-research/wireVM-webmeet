"""Check paired draw identities, projection probes, source digests and reconstructed archives."""
from base64 import b64decode
from hashlib import sha256
import json
import sys
from zipfile import ZipFile

from projection import digest, ledger, out, prior, read, save, names, root
sys.path.insert(0,str(root/'tools/simulation'))
from references32.delta import recover, zip_bytes
from common.training.export import packed

base = root/'models'


def compare(path):
    record = read(path)
    cfg = record['params']
    assert cfg['study']=='references33' and cfg['inputCondition']=='input4'
    assert cfg['adapter'] == digest(root/'tools/simulation/references33/projection.py')
    assert cfg['pairs'] == digest(path.with_suffix('.jsonl'))
    control = base/record['mode']/'weights/candidates/fit31'/path.name
    original = read(control)
    for k in ('accepted','draw','trace','trainScript','menu','seed','projection'):
        assert cfg[k] == original['params'][k]
    assert record['log']['pairs'] == original['log']['pairs']
    return record


def restore(path, policy, record):
    cfg = record['params']
    with ZipFile(policy) as src:
        info = json.loads(src.read('manifest.json'))
        before = src.read('weights')
    assert info['simulation']['supervision'] == cfg['supervision']
    assert info['simulation']['schedule'] == cfg['parentSchedule']
    assert info['simulation']['seed'] == cfg['seed']
    assert 'argumentOrder' not in info and 'binding' not in info
    vector = b64decode(record['binding']['float32le'],validate=True)
    keys = record['binding']['coordinates']
    assert len(vector) == 4 * len(keys)
    info['tensors']['binding.weight'] = dict(offset=len(before),shape=[len(keys)])
    info.update(simulation=cfg,binding=keys)
    body = zip_bytes(packed(info),'weights',before+vector)
    assert sha256(body).hexdigest() == record['sha256'], path


def archive():
    source = out
    if '--archive' in sys.argv:
        for supervision in ('full','follow'):
            files = [p for p in (source/supervision).iterdir() if p.suffix in ('.json','.jsonl')]
            assert len(files) == 36
            for p in files:
                save(ledger/supervision/p.name,p.read_bytes())


def verify():
    from io import BytesIO
    archive()
    samples = {}
    for mode in ('toolVSS','wireVSS'):
        for seed in (731,732,733):
            for supervision in ('follow','full'):
                stem = f'{mode}-input4-references32-{supervision}-{seed}'
                source = read(prior/f'{stem}.json')
                body = recover(prior/'delta'/f'{stem}.zip')
                assert sha256(body).hexdigest() == source['sha256']
                folder = ledger/supervision
                report = read(folder/f'{mode}-input4-{seed}.parity.json')
                timed = read(folder/f'{mode}-input4-{seed}.time.json')
                assert timed['source'] == source['sha256'] and timed['seconds'] > 0
                for name, probe in zip(names(mode,seed),report,strict=True):
                    path = folder/f'{name}.json'
                    record = compare(path)
                    assert record['params']['source'] == source['sha256'] == probe['source']
                    assert record['params']['supervision'] == supervision == probe['supervision']
                    assert record['sha256'] == probe['weights'] and name == probe['name']
                    assert probe['checked'] == len(record['parity']) and probe['maxError'] < 1e-8
                    restore(path,BytesIO(body),record)
                    rows = list(map(json.loads,path.with_suffix('.jsonl').read_bytes().splitlines()))
                    assert len(rows) == record['log']['pairs']
                    data = [[r[k] for k in ('parent','id','step','slot','op','good','available','uniform')] for r in rows]
                    assert data == samples.setdefault(seed,data)
                    assert all(r['bad'] == r['uniform' if 'random' in name else 'hard'] for r in rows)
                print(mode,seed,supervision,'projection parity and archive verified')


if __name__ == '__main__':
    verify()
