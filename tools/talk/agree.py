"""agree.py HOLDOUT.jsonl PAIRS.key.jsonl PAIRS.jsonl WORK [--count 300]: how often two labellers and the data give a message the same act, tone and move.

The most that a model can reach on labels is about what two careful labellers agree on. The first COUNT messages of the blind comparison are labelled again by
two Gemini models, each alone, from the briefs of the batch smalltalk181; nobody sees the labels of the data. Then every pair is compared, and smallTalk's choice too."""
import collections, itertools, json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
hold, keys, pairs, work = (Path(a).resolve() for a in sys.argv[1:5]); (work/'box').mkdir(parents=True, exist_ok=True)
count = int(sys.argv[sys.argv.index('--count') + 1]) if '--count' in sys.argv else 300
B = Path(__file__).resolve().parents[2].parent/'sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/briefs'
by = {}
for r in map(json.loads, hold.open()):
    for i, x in enumerate(r['turns']): by[f"{r['id']}-{i}" if len(r['turns']) > 1 else r['id']] = x
K, P = ([json.loads(l) for l in p.open()] for p in (keys, pairs)); turns = [by[k['id']] for k in K]
assert all(t['say'].strip() == p['message'] and k['id'] == p['id'] for t, p, k in zip(turns, P, K))
T = turns[:count]
labels = (B/'labels.md').read_text(); labels = labels[:labels.index('## field')]
ask = f'''{labels}
Above are the labels for what a visitor says to the assistant of a drawing page between requests. Label each message below with one act, one tone and one move.
"before" is the assistant's last reply, "known" what it knows of the visitor, "talk" how many talk-only messages came in a row, "drawn" whether the message also changed the drawing (then the move is mostly none).
When two seem to fit, take the one whose reaction would sound most natural to a friend.
Answer with one JSON object a line and nothing else (no tool, no file, no plan), for every message, in order: {{"n":0,"act":"interest","tone":"neutral","move":"more","second":"agreement"}}
"second" is another act that would do as well, or null.
'''
def run(job):
    m, i = job; out = work/f'{m}-{i}.txt'; rows = list(enumerate(T))[i * 50:(i + 1) * 50]
    if not out.exists():
        text = ask + '\n'.join(json.dumps({'n': n, 'message': t['say'], 'before': t.get('before') or '', 'known': {k: v for k, v in (t.get('known') or {}).items() if v}, 'talk': t.get('talk'), 'drawn': t.get('drawn')}, ensure_ascii=False) for n, t in rows)
        r = subprocess.run(['agy', '--sandbox', '--mode', 'accept-edits', '--print-timeout', '900s', '--model', m, '-p', text], cwd=work/'box', stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=1000)
        if r.stdout.count('"act"') < len(rows) * .9: return print(m, i, 'failed', (r.stderr or r.stdout)[-160:], flush=True)
        out.write_text(r.stdout)
M = ('gemini-4-carbon-medium', 'gemini-4-neon-medium')
with ThreadPoolExecutor(5) as x: list(x.map(run, [(m, i) for m in M for i in range((len(T) + 49) // 50)]))
S = {'data': dict(enumerate(T)), 'smallTalk': {n: K[n]['say'] or {} for n in range(len(T))}}
for m in M:
    S[m] = {}
    for f in work.glob(m + '-*.txt'):
        for l in f.open():
            try: d = json.loads(l.strip()); S[m][d['n']] = d
            except (ValueError, KeyError, TypeError): pass
for a, b in itertools.combinations(S, 2):
    both = [n for n in S[a] if n in S[b]]; print(a, '/', b, len(both), {k: f"{100 * sum(S[a][n].get(k) == S[b][n].get(k) for n in both) / max(1, len(both)):.0f}%" for k in ('act', 'tone', 'move')})
A = [n for n in S['data'] if all(n in S[m] for m in M)]
for name in ('data', 'smallTalk'):
    print(name, 'act is that of a labeller or one of their second choices', f"{100 * sum(S[name][n].get('act') in {S[m][n].get(k) for m in M for k in ('act', 'second')} for n in A) / len(A):.0f}%")
C = collections.Counter(tuple(sorted((S['data'][n]['act'], S[m][n]['act']))) for n in A for m in M if S['data'][n]['act'] != S[m][n]['act']); print('confused', C.most_common(12))
