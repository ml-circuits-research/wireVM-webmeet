"""Keep written conversations apart from the evaluation cases, before they enter a batch.
usage: apart.py IN.jsonl OUT.jsonl CASES_FOLDER...

A conversation is left out when one of its messages, with the names taken out, is a message of a case, or shares
three quarters of its words with one (messages of five words and more). The cases are those of every folder given:
both formats are read, a case with its final drawing and a conversation with declared operations.
Check-batch.py catches only a message executed word for word; a writer who was shown a case, or who thinks of the
same sentence, is caught here. Prints what was left out."""
import json, re, sys
from pathlib import Path
source, out, folders = Path(sys.argv[1]), Path(sys.argv[2]), [Path(p) for p in sys.argv[3:]]
words = lambda s: re.findall(r"[a-z0-9']+|_", s.lower())
cases = []
for folder in folders:
    for f in sorted(folder.glob('*.jsonl')):
        for line in f.open():
            r = json.loads(line)
            if r.get('turns') and isinstance(r['turns'][0], list):            # declared operations
                for t in r['turns']: cases.append((f.name, r['id'], words(re.sub(r'\{[A-H]\}', '_', ''.join(s['text'] for s in t)))))
            elif isinstance(r.get('board'), list):                             # a single written request
                cases.append((f.name, r['id'], words(re.sub(r'\{[A-H]\}', '_', r['text']))))
            else:                                                             # a final drawing
                names = sorted({*r.get('nodes', []), *r['board']['nodes']}, key=len, reverse=True)
                for t in (r['turns'] if 'turns' in r else [r['text']]):
                    for n in names: t = re.sub(re.escape(n), '_', t, flags=re.I)
                    cases.append((f.name, r['id'], words(t)))
near = lambda a, b: len(set(a) & set(b))/max(1, len(set(a) | set(b)))
kept, dropped = [], []
for line in source.open():
    d = json.loads(line); hit = None
    for t in d['turns']:
        m = words(re.sub(r'\{[A-H]\}', '_', ''.join(s['text'] for s in t)))
        if len(m) < 4: continue
        hit = next(((name, i, ' '.join(m)[:70]) for name, i, c in cases if m == c or len(m) >= 5 and near(m, c) >= .75), None)
        if hit: break
    (dropped if hit else kept).append((line, d['id'], hit))
out.write_text(''.join(line for line, _, _ in kept))
print(f'{source.name}: kept {len(kept)}, left out {len(dropped)} of {len(kept)+len(dropped)}, against {len(cases)} case messages')
for _, i, hit in dropped: print('   ', i, hit)
