"""unseen-wording.py RESULT_FOLDER [ROWS.jsonl ...]: which wordings of the cases no taught row holds.
After the review of 24 December, 10:46. A wording is a group of three words in a row, names masked: the labels of
the drawing and the names a request creates count as one mark. For each case of the five sets: the share of its
groups that stand in no taught request. The cases are then put in three equal groups by that share, and for each
group the steps the model ignored are counted. Last, the unseen groups that come back most in cases with a step
ignored or wrong: they name the wordings to write next. No model is run."""
import collections, glob, hashlib, json, re, sys
from pathlib import Path
here = Path(__file__).resolve().parent
root = here.parents[2]
cases_dir = root.parent/'nlu-demo/benchmarks/webmeet/cases/context/starts162'
folder = sys.argv[1]
files = sys.argv[2:] or sorted(glob.glob(str(root/'runs/ladder/old-rows-*.jsonl')) + glob.glob(str(root/'runs/v7/new*/rows-*.jsonl')))
WORD = re.compile(r"⟨n⟩|[a-z0-9]+(?:['’][a-z]+)?|->|<-|→|←|=>|<=|:")
def masked(text, names):
    text = text.lower()
    for n in sorted({str(x).lower() for x in names if str(x).strip()}, key=len, reverse=True):
        text = re.sub(r'(?<![a-z0-9])' + re.escape(n) + r'(?![a-z0-9])', ' ⟨n⟩ ', text)
    words = WORD.findall(text)
    out = []
    for w in words:                      # a run of names is one mark
        if w == '⟨n⟩' and out and out[-1] == '⟨n⟩': continue
        out.append(w)
    return out
groups = lambda words: {' '.join(words[i:i+3]) for i in range(len(words)-2)}
un = lambda s: re.sub(r'_([0-9a-fA-F]{2})', lambda m: chr(int(m.group(1), 16)), str(s).replace('literal.', ''))
taught, seen = set(), set()
for f in files:
    for line in open(f):
        r = json.loads(line)
        say = r.get('say') or ''
        # A written request of starts162 that no fit trains on is not taught: one parent in twelve, as in whole.py.
        parent = r.get('parent') or r['id']
        if parent.startswith('starts162-') and int(hashlib.sha256(parent.encode()).hexdigest()[:8], 16) % 12 == 0: continue
        if not say or say in seen: continue
        seen.add(say)
        names = [o.get('label') for o in r['scene']['objects'] if o.get('kind') == 'node']
        names += [un(c['args'][k]) for c in r['calls'] for k in ('name', 'query') if k in c['args']]
        taught |= groups(masked(say, names))
print('taught requests', len(seen), '| groups of three words', len(taught))
rows = []
for s in ('taught-phrasings', 'graph-requests', 'references', 'turns', 'heldout-wordings'):
    cases = {json.loads(l)['id']: json.loads(l) for l in open(cases_dir/(s+'.jsonl'))}
    for r in json.load(open(f'{folder}/{s}.json'))['rows']:
        q = cases[r['id']]
        names = list(q['nodes']) + [n.get('label', n) if isinstance(n, dict) else n for n in (q.get('board') or {}).get('nodes', [])]
        g = set()
        for t in q.get('turns') or [q.get('text', '')]: g |= groups(masked(t, names))
        if not g: continue
        new = g - taught
        asked = [str(n).lower() for n in q['nodes']]; drawn = [x.lower() for x in r['got']]
        want = {a.lower()+'>'+b.lower() for a, b in q['edges']}; links = {x.lower() for x in r['links']}
        missing = sum(a not in drawn for a in asked) + len(want - links)
        extra = sum(d not in asked for d in drawn) + len(links - want)
        rows.append(dict(set=s, share=len(new)/len(g), new=new, steps=len(asked)+len(want), missing=missing, extra=extra, whole=int(r['exact'])))
rows.sort(key=lambda x: x['share'])
third = len(rows)//3
print('| wording | cases | share of unseen groups | whole drawings | steps missing of 100 asked | unasked of 100 asked |')
print('| --- | ---: | ---: | ---: | ---: | ---: |')
for name, part in (('known', rows[:third]), ('middle', rows[third:2*third]), ('new', rows[2*third:])):
    steps = sum(x['steps'] for x in part)
    print(f"| {name} | {len(part)} | {100*part[0]['share']:.0f} to {100*part[-1]['share']:.0f} of 100 | {sum(x['whole'] for x in part)} | {100*sum(x['missing'] for x in part)/steps:.0f} | {100*sum(x['extra'] for x in part)/steps:.0f} |")
print('\n| set | cases | every group of three words is taught | whole among those | mean share of unseen groups | whole among the rest |')
print('| --- | ---: | ---: | ---: | ---: | ---: |')
for name in ('taught-phrasings', 'graph-requests', 'references', 'turns', 'heldout-wordings'):
    part = [x for x in rows if x['set'] == name]; known = [x for x in part if not x['new']]; rest = [x for x in part if x['new']]
    print(f"| {name} | {len(part)} | {len(known)} | {sum(x['whole'] for x in known)} | {100*sum(x['share'] for x in part)/len(part):.0f} of 100 | {sum(x['whole'] for x in rest)} of {len(rest)} |")
bad, good = collections.Counter(), collections.Counter()
for x in rows:
    for g in x['new']: (good if x['whole'] else bad)[g] += 1
print('\nunseen groups in cases that are not whole, and how often the same group stands in whole cases:')
for g, n in bad.most_common(int(40)): print(f'  {n:3} · {good[g]:2}  {g}')
