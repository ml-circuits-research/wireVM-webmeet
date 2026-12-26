"""speed.py: the time of the reading alone, the part between the vectors of the wires and the state a call is chosen from, for one decision.
One thread of the processor, random wires, 120 links in 100 wires; the middle of 40 runs, in milliseconds. The page runs other code, so the
ratios count and not the times."""
import importlib.util, re, statistics, sys, time
from pathlib import Path
import torch
from torch import nn
here = Path(__file__).resolve().parent; sys.path.insert(0, str(here.parent)); torch.set_num_threads(1)
def module(name, path):
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
f = module('mass', here.parent/'mass38/train.py').f; source = (here/'arms.py').read_text(); info = dict(roles=list(range(390)))
scope = dict(nn=nn, torch=torch, f=f, middle='bound', FROM=192, info=info)
for name in ('Bound', 'Asked', 'Graph'): exec(re.search(rf'^class {name}\(.*?(?=^(?:class |torch\.manual_seed))', source, re.S | re.M)[0], scope)
torch.set_num_threads(1); kinds = {'sum': f.MODELS['toolVSS'], 'bound': scope['Bound'], 'asked': scope['Asked'], 'graph': scope['Graph'], 'blocks1': f.MODELS['wireVSS'], 'blocks2': f.MODELS['wireVSS'], 'blocks': f.MODELS['wireVSS']}
sizes = (50, 85, 170, 500, 1000); print('wires'.ljust(9), *(str(n).rjust(8) for n in sizes), '  learned numbers of the reading')
for name, kind in kinds.items():
    m = nn.Module.__new__(kind); nn.Module.__init__(m); m.configure(dict(positions=2048, context='copied')); m.eval(); m.constants = 0
    if name in ('blocks1', 'blocks2'): m.blocks = m.blocks[:int(name[-1])]
    row = []
    for n in sizes:
        w = torch.randn(1, n, 192); k = n*12//10; m.now = torch.tensor([n-1]); m.links = torch.stack((torch.randint(0, n, (k,)), torch.randint(0, n, (k,)), torch.randint(1, 390, (k,)), torch.zeros(k, dtype=torch.long))); took = []
        with torch.no_grad():
            for _ in range(45): s = time.perf_counter(); m.represent(w); took.append(1000*(time.perf_counter()-s))
        row.append(statistics.median(took[5:]))
    print(name.ljust(9), *(f'{x:8.2f}' for x in row), f'  {sum(p.numel() for p in m.parameters())-(2048*192 if hasattr(m, "pos") else 0):,}')
