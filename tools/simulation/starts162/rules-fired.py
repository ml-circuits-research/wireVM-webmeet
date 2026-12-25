"""Which rules of the tools refused a call, over the result files of a measured archive.
usage: rules-fired.py FOLDER       FOLDER as written by the measures: sets/*.json, stories.json, stories-q.json

Owner, 25 December: a mistake is first a sign of too little data, and the tools hold too many rules. After a fit,
a rule that refuses nothing any more on these messages has no work left and is a candidate for removal. Counts
messages, not calls: a policy that repeats a refused call is counted once."""
import json, sys, collections
from pathlib import Path
folder = Path(sys.argv[1]); fired = collections.Counter(); messages = 0
for f in sorted([*folder.glob('sets/*.json'), *folder.glob('stories*.json')]):
    d = json.loads(f.read_text())
    rows = d['rows'] if 'rows' in d else [t for s in d['stories'] for t in s['turns']]
    messages += len(rows)
    for r in rows:
        for rule in set(r.get('refusals', [])): fired[rule] += 1
print(f'{messages} messages; rules that refused, by the number of messages:')
for rule, n in fired.most_common(): print(f'{n:5d}  {rule}')
