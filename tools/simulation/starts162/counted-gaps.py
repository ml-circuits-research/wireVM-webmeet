"""How many written messages teach a way of asking, beside how often a model gets it right.

usage: counted-gaps.py [ROWS.json ...]     ROWS.json: outputs of messages.mjs on messages kept out of the fits

Owner, 26 December 2026: look for the cause by counting what the data lacks and bring data for it, instead of comparing
two models by a point or two. Three counts over the whole batch, the kept-out messages beside them:
  - the operations declared, by message;
  - the arrows asked for in one message;
  - the ways of pointing at a node, and the words of an operation in a message that asks for something else (WAYS).
WAYS is a list of patterns for counting only. Nothing here reaches a model, a tool or the page."""
import glob, json, re, sys
from collections import Counter
from pathlib import Path
batch = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/starts162/authored'
WAYS = {
    'the one in the middle': r'\b(middle|centre|center|between them)\b',
    'first, second, last, former, latter': r'\b(first|second|third|last|former|latter)\b',
    'the other one, the others': r'\b(the other one|the others|the other two|the rest)\b',
    'without an arrow': r'(no arrows?|nothing attached|unconnected|not connected|on its own|by itself)',
    'the new one': r'\b(the new ones?|each new|new node|just added)\b',
    'the red one': r'\bthe (red|blue|green|teal|gold|purple|violet|orange|yellow|pink) (one|box|node)s?\b'}
MENTION = r'\b(arrow|line|link|connection|connector|edge) (from|between) \{[A-Z]\} (to|and) \{[A-Z]\}'
OF_ARROWS = {'arrow', 'unlink', 'reverse', 'redirect', 'reconnect', 'label'}
many = lambda n: 'none' if not n else str(n) if n < 3 else '3-4' if n < 5 else '5 or more'

ops, arrows, ways, total, mention = Counter(), Counter(), Counter(), 0, [0, 0]
for f in sorted(batch.glob('*.jsonl')):
    for line in f.open():
        for turn in json.loads(line).get('turns', []):
            text, do = ''.join(s['text'] for s in turn), [o[0] for s in turn for o in s['do']]
            total += 1; ops.update(set(do)); arrows[many(do.count('arrow'))] += 1
            for way, p in WAYS.items(): ways[way] += bool(do and re.search(p, text, re.I))
            if re.search(MENTION, text, re.I): mention[not OF_ARROWS & set(do)] += 1
rows = [x for f in sys.argv[1:] for report in json.load(open(f)).values() for x in report['rows']]
right = lambda some: f"{sum(x['right'] for x in some)} of {len(some)}" if some else '-'
print(f'{total} written messages, {len(rows)} kept out and played, right {right(rows)}\n')
print('operation: taught in messages'); print('  '+', '.join(f'{k} {n}' for k, n in ops.most_common()))
print('\narrows in a message: taught | right')
for k in ('none', '1', '2', '3-4', '5 or more'): print(f"  {k:10} {arrows[k]:6} | {right([x for x in rows if many(x['asked'].count('arrow')) == k])}")
print('\nway of pointing: taught | right')
for way, p in WAYS.items(): print(f"  {way:38} {ways[way]:6} | {right([x for x in rows if x['asked'] and re.search(p, x['say'], re.I)])}")
print(f'\nan arrow named by both ends: asked for or changed {mention[0]}, only mentioned {mention[1]}')
