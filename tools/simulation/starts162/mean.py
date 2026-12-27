"""The mean of the weights of several passes of one fit, as one archive.
usage: mean.py OUT.zip PASS1.zip PASS2.zip ...      the record OUT.json is that of the last pass, with the sources named

The passes of a fit differ by a few cases in either direction. Of runs/v31 (26 December) the three passes draw 663,
660 and 666 of 1,049 development cases whole and their mean 672. One archive alone comes back byte for byte."""
import json, sys, zipfile
from hashlib import sha256
from pathlib import Path
import numpy as np, torch
sys.path.insert(0, str(Path(__file__).resolve().parents[3]/'models/common/training'))
from export import pack_weights

out, *passes = map(Path, sys.argv[1:])
assert passes and not out.exists()
heads, sums = [], {}
for path in passes:
    with zipfile.ZipFile(path) as z: head, body = json.loads(z.read('manifest.json')), z.read('weights')
    heads.append(head)
    for key, spec in head['tensors'].items():
        shape, at = spec['shape'], spec['offset']
        if len(shape) == 1: x = np.frombuffer(body, '<f4', shape[0], at)
        else:
            scale = np.frombuffer(body, '<f4', shape[0], at).reshape([shape[0]]+[1]*(len(shape)-1))
            x = np.frombuffer(body, 'i1', int(np.prod(shape)), at+4*shape[0]).reshape(shape)*scale
        sums[key] = sums.get(key, 0)+x.astype(np.float64)/len(passes)
same = lambda head: {k: head[k] for k in ('mode', 'dataset', 'variant', 'roles', 'marks', 'wires', 'links', 'order') if k in head}
assert all(same(h) == same(heads[0]) and h['tensors'] == heads[0]['tensors'] for h in heads), 'Passes of different models'
pack_weights(out, {k: torch.tensor(v, dtype=torch.float32) for k, v in sums.items()}, {k: v for k, v in heads[-1].items() if k != 'tensors'})
digest = lambda path: sha256(path.read_bytes()).hexdigest()
record = json.loads(passes[-1].with_suffix('.json').read_text())
record = {**record, 'name': out.stem, 'sha256': digest(out), 'params': {**record['params'], 'mean': [digest(p) for p in passes]}}
out.with_suffix('.json').write_text(json.dumps(record, indent=1)+'\n')
