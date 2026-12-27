"""exact.py PACKS PACK ARCHIVE OUT.json N: (PACKS may be OTHER:PACKS, where a folder has no words that agree and the trainer needs one that has) the trainer's own code, whole.py, on the processor over the first N rows of PACKS/pack-PACK: the scores of the
tools at every taught step and whether the step is right. exact.mjs asks the page's code the same. exact.sh runs both."""
import json, os, sys
from pathlib import Path
import numpy as np, torch
folder, pack, archive, out, N = [Path(p).resolve() for p in sys.argv[1].split(':')], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5])
here = Path(__file__).resolve().parent; info = None
sys.path[:0] = [str(here.parent)]
source = (here/'whole.py').read_text(); source = source[:source.index('opt = torch.optim.AdamW')]
def put(a, b, n=1):
    global source
    assert source.count(a) == n or n is None and a in source, a; source = source.replace(a, b)
put("'cuda'", "'cpu'", None); put('.cuda()', '', None); put('torch.cuda.empty_cache()', 'None', None); put('torch.set_num_threads(2)', 'torch.set_num_threads(4)')
# The packs load on the processor, and one pack stands for the folder.
put('runs = base.runs\n', "runs = base.runs; _B = f.data.__globals__['Batches']; f.data.__globals__['Batches'] = lambda m, a, d, n: _B(m, a, 'cpu', n); _U = algebra.bundle; algebra.bundle = lambda p, s, d, **k: _U(p, s, d, 'cpu', **k)\n")
put("for p in folder.glob('pack-*') if p.is_dir()", f"for p in folder.glob('pack-{pack}') if p.is_dir()")
os.environ.update(START=str(Path(archive).resolve()), SHOWN='kept', SAID='archive')
from importlib import util
spec = util.spec_from_file_location('mass', here.parent/'mass38/train.py'); m = util.module_from_spec(spec); spec.loader.exec_module(m)
head = m.f.unpack(Path(archive).resolve())[0]; os.environ['MODEL'] = head['mode']
# The keys as the archive names them: the table may have grown since.
if head.get('wires'): own = Path(out).with_name('keys-of-the-archive.json'); own.write_text(json.dumps(head['wires'])); put('base = module(', f'algebra.table = Path({str(own)!r}); base = module(')
for key, name in (('wires', 'WIRES'), ('links', 'LINKS'), ('order', 'ORDER')): os.environ[name] = 'none' if not head.get(key) else ('holes' if head.get('holes') else 'keys') if key == 'wires' else head[key]
sys.argv = ['whole.py', str(Path(out).with_suffix('')), '0', *map(str, folder)]
g = {'__name__': 'whole', '__file__': str(here/'whole.py')}; exec(compile(source, 'whole.py', 'exec'), g)
mine = next(i for i, n in enumerate(g['packs']) if (g['runs']/n).resolve().parent == folder[-1])
model, rows = g['model'], []; model.eval(); N = min(N, len(g['ids'][mine]))
for n in range(0, N, 8):
    js = np.arange(n, min(n+8, N)); a, (enc, inp, types, pos, y) = g['batch'](mine, js)
    with torch.no_grad(): o, v = model(model.embed(*enc), inp, types, pos, y[:, 1], y[:, 2], previous=y[:, 3:-1])
    if g['values']: v = model.cleaned()[0]
    asked = model.kept['scores'] if g['values'] else v
    for r in range(len(js)):
        s = np.flatnonzero(a == r); right = (o[s].argmax(-1) == y[s, 2]) & ((v[s].argmax(-1) == y[s, 3:]) | (y[s, 3:] < 0)).all(1)
        rows.append(dict(id=g['ids'][mine][js[r]], logits=[[round(x, 5) for x in o[k].tolist()] for k in s], right=right.tolist(),
                         args=[[sorted(round(x, 5) for x in asked[k, i].tolist() if x > -9e3) for i in range(int((y[k, 3:] >= 0).sum()))] for k in s]))
Path(out).write_text(json.dumps(dict(rows=rows)))
