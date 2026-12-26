"""ceiling.py PACK [ROWS]: with nothing learned, how many taught calls come back whole when their exact vector is cleaned under the schema.
What is lost here no policy that writes such a vector can win: arguments on wires whose codes are equal. Runs on the processor."""
import json, re, sys
from pathlib import Path
import numpy as np, torch
from torch import nn
here = Path(__file__).resolve().parent; sys.path[:0] = [str(here.parents[2]/'models'), str(here.parent)]
from common.training.batches import Batches
pack, count = Path(sys.argv[1]), int(sys.argv[2]) if len(sys.argv) > 2 else 1500; torch.set_num_threads(4)
import base64, subprocess
source = (here/'arms.py').read_text(); body = re.search(r'^class Calls.*?(?=^torch\.manual_seed)', source, re.S | re.M)[0]; body = body[:body.index('\nclass Bound')] if '\nclass Bound' in body else body
meta = json.loads((pack/'input4.json').read_text()); menu = meta['menu']
with np.load(pack/'input4.npz', allow_pickle=False) as z: arrays = {k: z[k] for k in z.files if k not in ('atoms', 'memory')}
b = Batches(menu, arrays, 'cpu', 12); S = menu['constants']; rows = np.random.default_rng(5).permutation(len(b.actions))[:count]; domain = torch.tensor(menu['domain'], dtype=torch.bool)
for way in ('vector', 'placed', 'linked'):
    scope = dict(nn=nn, torch=torch, np=np, json=json, subprocess=subprocess, menu=menu, way=way, here=here, middle='bound', FROM=192); exec(body, scope); calls = scope['Calls'](len(b.roles)); n = good = tool = twins = 0; short = []
    for k in range(0, len(rows), 8):
        enc, inp, types, a, y = b.batch(np.sort(rows[k:k+8])); ids = inp[0]
        with torch.no_grad():
            code = calls.codes(enc, ids, S, a, inp[1]); o, v = calls.clean(calls.target(y, code, a), code, a, y[:, 2]); given = y[:, 3:] >= 0
            ok = domain[y[:, 2]].gather(2, types[a, None, :].expand(-1, domain.shape[1], -1).long()) & (torch.arange(v.shape[2])[None, None] < S+y[:, 1, None, None])
            same = (torch.bmm(code[torch.arange(len(y))[:, None], y[:, 3:].clamp_min(0)], code.transpose(1, 2)) > calls.D*.999) & ok
            right = (~given | (v.masked_fill(~ok, -torch.inf).argmax(-1) == y[:, 3:])).all(1); t = o.argmax(-1) == y[:, 2]
        n += len(y); tool += int(t.sum()); good += int((t & right).sum()); twins += int(((same.sum(2) > 1) & given).any(1).sum())
    print(dict(way=way, decisions=n, tool=round(100*tool/n, 2), wholeCall=round(100*good/n, 2), argumentHasATwin=round(100*twins/n, 2)), flush=True)
