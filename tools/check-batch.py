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
    elif m.exists():
        if json.loads(m.read_text())['files'] != now: bad.append(f'{folder} differs from its manifest')
    elif folder == cases:
        children = sorted(folder.rglob('manifest.json'))
        if not children: bad.append(f'{folder} has no manifest.json')
        for cm in children:
            cf = cm.parent
            doc = json.loads(cm.read_text())
            if 'files' in doc and doc['files'] != files(cf): bad.append(f'{cf} differs from its manifest')
    else:
        bad.append(f'{folder} has no manifest.json')
# The names on the drawing of a case; a built row has its scene and not a board.
def names(r):
    if 'board' in r:
        bn = r['board'].get('nodes', []) if isinstance(r['board'], dict) else (r['board'] if isinstance(r['board'], list) else [])
        return {*(r.get('nodes') or []), *(bn or [])}
    return {o['label'] for o in r.get('scene', {}).get('objects', []) if o.get('label')}
clean = lambda s: re.sub(r'\s+', ' ', s).strip().lower()
def turn_texts(t):
    if isinstance(t, str): return t
    if isinstance(t, dict): return t.get('say') or t.get('text') or ''
    if isinstance(t, list): return ''.join(s.get('text', '') if isinstance(s, dict) else str(s) for s in t)
    return ''
# Rows of the batch that no fit reads, each with its reason.
out = {json.loads(l)['id'].split('-', 1)[-1] for l in (batch/'left-out.jsonl').open()} if (batch/'left-out.jsonl').exists() else set()
taught = set()
for sub in ('episodes', 'fit'):
    d = batch/sub
    if not d.exists(): continue
    for p in sorted(d.rglob('*.jsonl*')):
        for r in lines(p):
            if 'say' in r and isinstance(r['say'], str): taught.add(clean(r['say']))
            elif 'turns' in r:
                for t in r['turns']:
                    s = turn_texts(t)
                    if s: taught.add(clean(s))
wording = set()
authored = batch/'authored'
if authored.exists():
    for p in sorted(authored.rglob('*.jsonl*')):
        for r in lines(p):
            if r.get('id') in out: continue
            if 'turns' in r:
                turns = [turn_texts(t) for t in r['turns']]
            elif 'say' in r or any(isinstance(r.get(k), dict) and r[k].get('say') for k in ('t1', 't2', 't3')):
                turns = [r['say']] if isinstance(r.get('say'), str) else []
                for k in ('t1', 't2', 't3'):
                    if isinstance(r.get(k), dict) and isinstance(r[k].get('say'), str):
                        turns.append(r[k]['say'])
            elif 'text' in r and not (set(r.keys()) & {'part', 'template', 'sentences', 'reply'}):
                turns = [r['text']]
            else:
                continue
            for t in turns:
                if t and not re.search(r'\{[A-H]\}', t):
                    taught.add(clean(t))
            wording |= {clean(re.sub(r'\{[A-H]\}', '_', t)) for t in turns if t}
skip_dirs = {'sol', 'opus'}
for p in sorted(cases.rglob('*.jsonl*')):
    rel = p.relative_to(cases)
    if set(rel.parts) & skip_dirs: continue
    rows = lines(p); same = []; near = 0; checked = 0
    for r in rows:
        if not isinstance(r, dict): continue
        if 'turns' in r:
            turns = r['turns']
        elif 'text' in r or 'say' in r:
            turns = [r.get('text', r.get('say'))]
        else:
            continue
        if not turns: continue
        checked += 1
        if isinstance(turns[0], list):
            # A case written like a training conversation: segments, and letters for the names. It has no names to
            # execute, so a message with six words of its own that is also written in the batch is the same. Shorter ones,
            # such as "remove the arrow from _ to _", are what anybody says, and are counted as a taught wording.
            said = [clean(re.sub(r'\{[A-H]\}', '_', turn_texts(t))) for t in turns]
            if any(t in wording and len(re.findall(r"[a-z][a-z'-]*", t)) >= 6 for t in said): same.append(r.get('id', '?'))
            near += any(t in wording for t in said)
            continue
        said = [turn_texts(t) for t in turns]
        # A case is one message, or several in order, and the drawing that must come out.
        if any(clean(t) in taught for t in said if t): same.append(r.get('id', '?'))
        blank = []
        for t in said:
            for n in sorted(names(r), key=len, reverse=True): t = re.sub(re.escape(n), '_', t, flags=re.I)
            blank.append(clean(t))
        near += any(t in wording for t in blank if t)
    if not checked: continue
    print(f'{rel}: {checked} requests, {len(same)} taught word for word, {near} with a taught wording')
    if same: bad.append(f'{rel}: {len(same)} requests are training requests')
print('\n'.join(bad) or 'ok'); sys.exit(bool(bad))
