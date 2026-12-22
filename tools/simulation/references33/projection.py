"""Apply the frozen fit31 procedure to one references32 input4 parent at a time."""
from pathlib import Path
import json
import os
import sys
import time

here = Path(__file__).resolve().parent
root = here.parents[2]
sys.path.insert(0,str(here.parent/'fit31'))
import assemble as archive
from assemble import digest

ledger = root/'tests/lineage/simulation/references33'
prior = ledger.parent/'references32'
out = root/'runs/references33'


def read(p):
    return json.loads(p.read_bytes())


def save(path, payload):
    if path.exists():
        assert path.read_bytes() == payload
    else:
        path.parent.mkdir(parents=True,exist_ok=True)
        with path.open('xb') as f:
            f.write(payload)


def source(mode, supervision, seed):
    assert mode in ('toolVSS','wireVSS') and supervision in ('full','follow')
    assert seed in (731,732,733)
    name = f'{mode}-input4-references32-{supervision}-{seed}'
    source_file = root/'runs/references32'/f'{name}.zip'
    summary = prior/f'{name}.json'
    record = read(summary)
    assert record['sha256'] == digest(source_file)
    assert not record['params']['smoke'] and record['params']['supervision'] == supervision
    path = out/'parents'/source_file.name
    path.parent.mkdir(parents=True,exist_ok=True)
    if not path.exists():
        os.link(source_file,path)
    save(path.with_suffix('.json'),summary.read_bytes())
    assert digest(path) == record['sha256']
    return path,record


def install_source(mode, supervision, seed):
    # The original trainer resolves both archive and summary from a fixed parent path.
    # Supply the same new path to both of its readers in this isolated process.
    path,record = source(mode,supervision,seed)
    def selected(name, condition):
        assert name == mode and condition == 'input4'
        return path
    archive.parent = selected
    return record


def names(mode,seed):
    return [f'{mode}-input4-{arm}-{seed}' for arm in ('random','contrast')]


def fit(mode, supervision, seed):
    import torch
    import fit_projection as original
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    pins = {here.parent/'fit31/fit_projection.py':'095abae4ab62f0ea2dc77a0ebbf46f2946c9bf5384e9649aa16763ac665a485c',
            here.parent/'fit31/assemble.py':'9dd15a90a7f23bfda8c6ea6a504a4e22335ed12cc89ba114b25b998d7b5c6d0e',
            here.parent/'binding.py':'f22d8029246108321798f4f6e0a87679362e937da0c1e6ccabaa029422c1f360'}
    assert all(digest(f) == sha for f,sha in pins.items())
    record = install_source(mode,supervision,seed)
    original.parent = archive.parent
    def assemble(data,dest):
        data['params'].update(study='references33',supervision=supervision,
                              parentSchedule=record['params']['schedule'],adapter=digest(Path(__file__)))
        return archive.assemble(data,dest)
    original.assemble = assemble
    folder = out/supervision
    folder.mkdir(exist_ok=True,parents=True)
    start = time.monotonic()
    meta,rows,arrays = original.read_training('input4')
    assert len(rows) == 846 and meta['rows'] == 846
    assert digest(root/'runs/fit31/input4.npz') == '291b73ef3d28f62b53e1edbf482603d76c0f8b95ddd12fd92aea13cd67db4099'
    info,groups = original.collect(mode,'input4',meta,rows,arrays)
    assert info['simulation'] == record['params']
    original.fit(mode,'input4',info,meta,groups,seed,folder)
    stop = time.monotonic()
    for name in names(mode,seed):
        base = root/'runs/fit31'/f'{name}.json'
        local = read(folder/f'{name}.json')
        assert local['params']['draw'] == read(base)['params']['draw']
        assert local['params']['source'] == record['sha256']
        assert local['params']['trace'] == read(base)['params']['trace']
    original.dump(folder/f'{mode}-input4-{seed}.time.json',
                  dict(seconds=stop-start,source=record['sha256'],mode=mode,
                       seed=seed,supervision=supervision))


def rebuild():
    for mode in ('toolVSS','wireVSS'):
        for supervision in ('follow','full'):
            for seed in (731,732,733):
                install_source(mode,supervision,seed)
                for name in names(mode,seed):
                    file = ledger/supervision/f'{name}.json'
                    target = out/supervision/file.name
                    save(target,file.read_bytes())
                    zipfile = target.with_suffix('.zip')
                    if not zipfile.exists():
                        archive.assemble(read(file),zipfile)
                    assert digest(zipfile) == read(file)['sha256']


if __name__ == '__main__':
    if sys.argv[1] == '--rebuild':
        rebuild()
    else:
        fit(sys.argv[1],sys.argv[2],int(sys.argv[3]))
