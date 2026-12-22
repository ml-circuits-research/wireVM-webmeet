"""Fit the same unordered projection as references33 on the specified matched parent."""
from pathlib import Path
import sys
import time

import torch

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'fit31'))
import fit_projection as original
import assemble
from assemble import digest,root

work = root/'runs/references34'


def main(mode,allocation,seed):
    assert mode in ('toolVSS','wireVSS') and allocation in ('repeat','explicit')
    assert seed in (731,732,733)
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    folder = work/allocation
    source = folder/'parents'/f'{mode}-input4-references32-full-{seed}.zip'
    meta = original.read(source.with_suffix('.json'))
    assert digest(source) == meta['sha256']
    assert meta['params']['study'] == 'references34' and meta['params']['allocation'] == allocation
    assert meta['params']['supervision'] == 'full' and not meta['params']['smoke']
    assert digest(here.parent/'fit31/fit_projection.py') == '095abae4ab62f0ea2dc77a0ebbf46f2946c9bf5384e9649aa16763ac665a485c'
    assert digest(here.parent/'binding.py') == 'f22d8029246108321798f4f6e0a87679362e937da0c1e6ccabaa029422c1f360'
    assert digest(root/'runs/fit31/input4.npz') == '291b73ef3d28f62b53e1edbf482603d76c0f8b95ddd12fd92aea13cd67db4099'
    # Only the location of the checked parent and additional lineage fields change.
    def parent(name,condition):
        assert name == mode and condition == 'input4'
        return source
    def export(data,path):
        data['params'].update(study='references34',allocation=allocation,supervision='full',
                              parentSchedule=meta['params']['schedule'],adapter=digest(Path(__file__)))
        return assemble.assemble(data,path)
    original.parent = assemble.parent = parent
    original.assemble = export
    start = time.monotonic()
    config, rows, arrays = original.read_training('input4')
    assert len(rows) == 846
    info, groups = original.collect(mode,'input4',config,rows,arrays)
    assert info['simulation'] == meta['params']
    original.fit(mode,'input4',info,config,groups,seed,folder)
    elapsed = time.monotonic() - start
    for arm in ('random','contrast'):
        name = f'{mode}-input4-{arm}-{seed}.json'
        old = original.read(root/'models'/mode/'weights/candidates/fit31'/name)
        new = original.read(folder/name)
        assert all(old['params'][k] == new['params'][k] for k in ('accepted','draw','trace','trainScript'))
        assert new['params']['source'] == meta['sha256']
    original.dump(folder/f'{mode}-input4-{seed}.time.json',
                  dict(seconds=elapsed,source=meta['sha256'],mode=mode,seed=seed,allocation=allocation))


if __name__ == '__main__':
    main(sys.argv[1],sys.argv[2],int(sys.argv[3]))
