"""Cross-check full pworker preparations, using the normal training loader without fitting."""
from collections import Counter
import json
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'models'))
from train import materialize, digest
import numpy as np

def check(directory, experiment):
    args = SimpleNamespace(prepared=directory, experiment=experiment)
    report = {}
    prior = None
    for mode in ('toolVSS','wireVSS'):
        menu, arrays = materialize(mode, args, None)
        gold = arrays['gold']
        dev = arrays['dev']
        assert len(dev) == len(arrays['lens'])
        assert np.all(gold[1:,0] >= gold[:-1,0]) and gold[0,0] == 0
        assert np.all(gold[:,1] < arrays['lens'][gold[:,0]])
        last = np.flatnonzero(np.r_[gold[:-1,0] != gold[1:,0], True])
        assert np.array_equal(gold[last,0], np.arange(len(dev)))
        assert np.array_equal(np.flatnonzero(gold[:,2] == 0),last)
        assert np.all(gold[:,3:] < menu['constants'] + gold[:,1,None])
        if prior is not None:
            assert prior[0] == menu['ops']
            assert np.array_equal(prior[1],dev)
            assert np.array_equal(prior[2],gold[:,2])
        prior = menu['ops'],dev,gold[:,2].copy()
        lengths = np.diff(np.r_[-1,last])-1
        meta=json.loads((directory/mode/'manifest.json').read_text())
        item=dict(source=digest(directory/mode/'manifest.json'),arrays=meta['arrays'])
        for split, mask in [('train',~dev),('dev',dev)]:
            op_counts=np.bincount(gold[mask[gold[:,0]],2],minlength=len(menu['ops']))
            item[split] = dict(turns=int(mask.sum()),decisions=int(op_counts.sum()),
                               callsPerTurn=Counter(lengths[mask].tolist()),
                               actions={op or 'STOP':int(v) for op,v in zip(menu['ops'], op_counts, strict=True)})
        report[mode]=item
    print(json.dumps(report,indent=2,sort_keys=True))

if __name__ == '__main__':
    check(Path(sys.argv[1]),sys.argv[2])
