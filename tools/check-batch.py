"""check-batch.py BATCH CASES [--write]: one training batch against its evaluation cases.
BATCH is a folder of sop-llm-dataset/datasets/common/simulation/batches, CASES one of nlu-demo/benchmarks/webmeet/cases.
Fails when a file differs from the manifest or an evaluation request was executed as training, word for word.
Reports requests whose wording, with the names taken out, is also taught: short ones such as "Connect X to Y" are expected."""
import gzip, hashlib, json, re, sys
from pathlib import Path
batch, cases = map(Path, sys.argv[1:3])
lines = lambda p: [json.loads(l) for l in (gzip.open(p, 'rt') if p.suffix == '.gz' else p.open()) if l.strip()]
def entry(p): return dict(sha256=hashlib.sha256(p.read_bytes()).hexdigest(), rows=len(lines(p)))
def files(folder): return {str(p.relative_to(folder)): entry(p) for p in sorted(folder.rglob('*.jsonl*'))}
bad = []
for folder in (batch, cases):
    m = folder/'manifest.json'; now = files(folder)
    if '--write' in sys.argv:
        old = json.loads(m.read_text()) if m.exists() else {}
        m.write_text(json.dumps({**old, 'files': now}, indent=1)+'\n')
    elif json.loads(m.read_text())['files'] != now: bad.append(f'{folder} differs from its manifest')
clean = lambda s: re.sub(r'\s+', ' ', s).strip().lower()
taught = {clean(r['say']) for p in (batch/'episodes').glob('*.gz') for r in lines(p)}
wording = set()
for p in (batch/'authored').glob('*.jsonl'):
    for r in lines(p):
        turns = [''.join(s['text'] for s in t) for t in r['turns']] if 'turns' in r else [r['text']]
        wording |= {clean(re.sub(r'\{[A-H]\}', '_', t)) for t in turns}
for p in sorted(cases.glob('*.jsonl')):
    rows = lines(p); same = [r['id'] for r in rows if clean(r['text']) in taught]; near = 0
    for r in rows:
        t = r['text']
        for n in sorted({*r['nodes'], *r['board']['nodes']}, key=len, reverse=True): t = re.sub(re.escape(n), '_', t, flags=re.I)
        near += clean(t) in wording
    print(f'{p.name}: {len(rows)} requests, {len(same)} executed in training word for word, {near} with a taught wording')
    if same: bad.append(f'{p.name}: {len(same)} requests are training requests')
print('\n'.join(bad) or 'ok'); sys.exit(bool(bad))
