"""Give an archive the rows of the operations that a later version of execution appends to the menu.
usage: widen.py SOURCE.zip MENU.json OUT.zip        MENU.json is the output of menu.mjs for the later version

Every tensor is copied byte for byte. The three tables with a row for each operation get rows for the new ones:
op.weight and role.weight rows of zeros, op.bias a value below every bias the archive has, so that the widened
archive chooses exactly what the source chooses until it is fitted. A trial archive: it stays in runs/."""
import json, sys, zipfile
from hashlib import sha256
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[3]/'models/common/training'))
from export import archive, packed

source, menu, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
with zipfile.ZipFile(source) as z: info, body = json.loads(z.read('manifest.json')), z.read('weights')
tensors = info['tensors']
old, new = tensors['op.bias']['shape'][0], len(menu['ops'])
stride = tensors['role.weight']['shape'][0]//old
assert tensors['op.weight']['shape'][0] == old and tensors['role.weight']['shape'][0] == old*stride and new > old
assert max(map(len, menu['slots'])) <= stride and 'gain.weight' not in tensors
assert info['dataset'] != menu['dataset'] and menu['execution'] > info['simulation']['execution']
grow = {'op.weight': new-old, 'op.bias': new-old, 'role.weight': (new-old)*stride}
ends = sorted(t['offset'] for t in tensors.values())+[len(body)]
bias = np.frombuffer(body, '<f4', old, tensors['op.bias']['offset'])
result, table = bytearray(), {}
for key, t in tensors.items():                       # in the order of the archive
    part, shape = body[t['offset']:ends[ends.index(t['offset'])+1]], list(t['shape'])
    table[key] = dict(offset=len(result), shape=shape)
    if key not in grow: result.extend(part); continue
    rows = grow[key]
    if len(shape) == 1:
        result.extend(part); result.extend(np.full(rows, bias.min()-4, '<f4').tobytes())
    else:
        scales = shape[0]*4
        assert len(part) == scales+shape[0]*shape[1]
        result.extend(part[:scales]); result.extend(np.full(rows, 1e-12/127, '<f4').tobytes())
        result.extend(part[scales:]); result.extend(bytes(rows*shape[1]))
    shape[0] += rows
    assert len(result) % 4 == 0
simulation = {**info['simulation'], 'menu': menu['dataset'], 'execution': menu['execution'],
              'widened': dict(source=sha256(source.read_bytes()).hexdigest(), operations=menu['ops'][old:])}
archive(out, {'manifest.json': packed({**info, 'dataset': menu['dataset'], 'tensors': table, 'simulation': simulation}), 'weights': bytes(result)})
