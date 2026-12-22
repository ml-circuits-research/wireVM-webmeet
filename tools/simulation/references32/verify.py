"""Check every assignment, reconstruction, label and training trace without inference."""
from hashlib import sha256
from itertools import product
import json
import sys

from delta import work, ledger, root, parent, read, recover, sha


def archive_inputs():
    for k in ('input4.json','input4.jsonl','sources.json'):
        f, target = work/k, ledger/k
        if '--archive' in sys.argv and not target.exists():
            with target.open('xb') as output:
                output.write(f.read_bytes())
        if f.exists():
            assert sha(f) == sha(target)
    info = read(ledger/'input4.json')
    assert info['encoder'] == sha(root/'tools/simulation/references32/encode.mjs')
    assert info['trace'] == sha(ledger/'input4.jsonl')
    assert info['data'] == sha(ledger/'sources.json') and not info['smoke']
    sources = read(ledger/'sources.json')
    assert not sources['smoke']
    data = root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'
    for folder, files in sources['sources'].items():
        d = data if folder == 'base' else data/folder
        for kind in ('accepted','verification'):
            assert files[kind] == sha(d/(kind+'.jsonl'))
    visible = root.parent/'nlu-demo/benchmarks/webmeet/cases/context'
    for f in (visible/'clutter/requests.jsonl',visible/'references31/pairs.jsonl'):
        assert sha(f) == sources['held'][f.name]
    rows = list(map(json.loads,(ledger/'input4.jsonl').read_bytes().splitlines()))
    assert sources['orderedIds'] == [x['id'] for x in rows]
    assert info['rows'] == len(rows) == sources['branches'] == 2*sources['parents']
    for r in rows:
        first, last = r['previous'], r['final']
        assert first['operation'] == 'tool.draw-inspect'
        assert first['before'] == first['after'] == last['before'] != last['after']
        assert first['pointer'] == last['pointer']
        assert last['context']['turns'][-2:] == ['user','assistant']
        for turn in (first,last):
            action, stop = turn['targets']
            assert stop[1] == 0 and info['menu']['ops'][action[1]] == turn['operation']
    return info


def verify():
    info = archive_inputs()
    total = info['rows'] * 2
    for seed in (731,732,733):
        common_order = None
        for mode in ('toolVSS','wireVSS'):
            plan = read(ledger/f'{mode}-{seed}-schedule.json')
            assert len(plan) == 3
            checksum = sha256(json.dumps(plan,sort_keys=True).encode()).hexdigest()
            if common_order is None:
                common_order = checksum
            assert checksum == common_order
            for epoch in plan:
                new = [i for old,indices in epoch if not old for i in indices]
                replay = [i for old,indices in epoch if old for i in indices]
                assert sorted(new) == list(range(total))
                assert len(set(replay)) == len(replay) == total
                assert sorted(i | 1 for i in new) == [i | 1 for i in range(total)]
            check = []
            for arm in ('follow','full'):
                name = f'{mode}-input4-references32-{arm}-{seed}'
                archive = ledger/'delta'/(name+'.zip')
                summary = read(ledger/f'{name}.json')
                cfg = summary['params']
                assert summary['name'] == name and summary['mode'] == mode
                assert summary['delta'] == sha(archive)
                assert cfg['source'] == sha(parent(mode))
                assert not cfg['smoke'] and cfg['schedule'] == checksum
                assert [cfg['seed'],cfg['supervision'],cfg['inputCondition']] == [seed,arm,'input4']
                assert cfg['newTrace'] == info['trace'] and cfg['data'] == info['data']
                assert cfg['menu'] == info['menu']['dataset']
                assert summary['sha256'] == sha256(recover(archive)).hexdigest()
                assert all(r['new'] == total*2 and r['steps'] == len(epoch)
                           for r,epoch in zip(summary['log'],plan,strict=True))
                check.append([r['decisions'] for r in summary['log']])
            assert check[0] == check[1]
            print(mode,seed,'paired decisions',check[0])


if __name__ == '__main__':
    verify()
