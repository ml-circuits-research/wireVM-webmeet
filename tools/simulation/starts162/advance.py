"""Give an archive the number of a later version of execution that shows the policy the same menu and the same input.
usage: advance.py SOURCE.zip MENU.json OUT.zip      MENU.json is the output of menu.mjs for the later version

For a version that changes only what a tool does with a call, as version 9 does with the places of a layout. Every
tensor is copied byte for byte; the manifest gets the new number and the hash of the source. Refused where the
later version compiles another menu: such an archive is widened (widen.py) and fitted. A record SOURCE.json is
copied to OUT.json with the new number and hash."""
import json, sys, zipfile
from hashlib import sha256
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3]/'models/common/training'))
from export import archive, packed

source, menu, out = Path(sys.argv[1]), json.loads(Path(sys.argv[2]).read_text()), Path(sys.argv[3])
with zipfile.ZipFile(source) as z: info, body = json.loads(z.read('manifest.json')), z.read('weights')
simulation = info['simulation']
assert menu['execution'] > simulation['execution'], 'Not a later version'
assert menu['dataset'] == simulation['menu'] == info['dataset'], 'The later version compiles another menu'
assert len(menu['ops']) == info['tensors']['op.bias']['shape'][0]
simulation = {**simulation, 'execution': menu['execution'],
              'advanced': dict(source=sha256(source.read_bytes()).hexdigest(), execution=simulation['execution'])}
archive(out, {'manifest.json': packed({**info, 'simulation': simulation}), 'weights': body})
# The record that stands beside an archive, where the source has one.
record = source.with_suffix('.json')
if record.exists():
    r = json.loads(record.read_text())
    r = {**r, 'name': out.stem, 'sha256': sha256(out.read_bytes()).hexdigest(),
         'params': {**r['params'], 'execution': menu['execution'], 'advanced': simulation['advanced']}}
    out.with_suffix('.json').write_text(json.dumps(r, indent=1)+'\n')
print(json.dumps(dict(out=str(out), sha256=sha256(out.read_bytes()).hexdigest(), execution=menu['execution'], source=simulation['advanced']['source'])))
