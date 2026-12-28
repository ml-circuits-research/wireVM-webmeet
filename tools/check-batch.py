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
# The names on the drawing of a case; a built row has its scene and not a board.
def names(r):
    if 'board' in r: return {*r['nodes'], *r['board']['nodes']}
    return {o['label'] for o in r.get('scene', {}).get('objects', []) if o.get('label')}
clean = lambda s: re.sub(r'\s+', ' ', s).strip().lower()
# Rows of the batch that no fit reads, each with its reason.
out = {json.loads(l)['id'].split('-', 1)[-1] for l in (batch/'left-out.jsonl').open()} if (batch/'left-out.jsonl').exists() else set()
taught = {clean(r['say']) for p in (batch/'episodes').glob('*.gz') for r in lines(p)}
wording = set()
for p in (batch/'authored').glob('*.jsonl'):
    for r in lines(p):
        if r['id'] in out: continue
        turns = [''.join(s['text'] for s in t) for t in r['turns']] if 'turns' in r else [r['text']]
        wording |= {clean(re.sub(r'\{[A-H]\}', '_', t)) for t in turns}
for p in sorted(cases.glob('*.jsonl*')):
    rows = lines(p); same = []; near = 0
    for r in rows:
        turns = r['turns'] if 'turns' in r else [r.get('text', r.get('say'))]
        if turns and isinstance(turns[0], list):
            # A case written like a training conversation: segments, and letters for the names. It has no names to
            # execute, so a message with six words of its own that is also written in the batch is the same. Shorter ones,
            # such as "remove the arrow from _ to _", are what anybody says, and are counted as a taught wording.
            said = [clean(re.sub(r'\{[A-H]\}', '_', ''.join(s['text'] for s in t))) for t in turns]
            if any(t in wording and len(re.findall(r"[a-z][a-z'-]*", t)) >= 6 for t in said): same.append(r['id'])
            near += any(t in wording for t in said)
            continue
        # A case is one message, or several in order, and the drawing that must come out.
        if any(clean(t) in taught for t in turns): same.append(r['id'])
        blank = []
        for t in turns:
            for n in sorted(names(r), key=len, reverse=True): t = re.sub(re.escape(n), '_', t, flags=re.I)
            blank.append(clean(t))
        near += any(t in wording for t in blank)
    print(f'{p.name}: {len(rows)} requests, {len(same)} taught word for word, {near} with a taught wording')
    if same: bad.append(f'{p.name}: {len(same)} requests are training requests')
print('\n'.join(bad) or 'ok'); sys.exit(bool(bad))
