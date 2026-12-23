"""What kind of mistakes are left on taught wordings with other names? Reads one report of memorise.py.
usage: errors.py REPORT.json [EXAMPLES]
For a wrong name of a new node, the chosen text is compared with the names the request asks for."""
from collections import Counter
from pathlib import Path
import json, re, sys
import numpy as np
runs = Path(__file__).resolve().parents[3]/'runs'
def seed(t):
    h = 2166136261
    for c in t.encode(): h = ((h ^ c)*16777619) & 0xffffffff
    return h or 1
report = json.loads(Path(sys.argv[1]).read_text()); folder = runs/report['folder']; show = int(sys.argv[2]) if len(sys.argv) > 2 else 0
TEXT = seed('r'+json.dumps(['vm.value', 'text', 'str', 0], separators=(',', ':')))
where, packs = {}, {}
for p in sorted(folder.glob('pack-*')):
    if not p.is_dir(): continue
    for j, l in enumerate((p/'input4.jsonl').open()): where[json.loads(l)['id']] = (p, j)
say = {}
for p in folder.glob('rows-*.jsonl'):
    for l in p.open():
        r = json.loads(l); say[r['id']] = r['say']
def pack(p):
    if p not in packs:
        with np.load(p/'input4.npz') as z: d = {k: z[k] for k in ('wire', 'lens', 'sizes', 'atoms')}
        d['starts'] = np.cumsum(d['lens'])-d['lens']; d['cum'] = np.cumsum(d['sizes'])-d['sizes']
        d['constants'] = json.loads((p/'input4.json').read_bytes())['menu']['constants']; d['ops'] = json.loads((p/'input4.json').read_bytes())['menu']['ops']
        packs[p] = d
    return packs[p]
def text(d, row, pointer, known):
    if pointer < d['constants']: return '(a fixed value)'
    e = d['wire'][d['starts'][row]+pointer-d['constants']]
    for r, v in d['atoms'][d['cum'][e]:d['cum'][e]+d['sizes'][e]].tolist():
        if r == TEXT: return known.get(v, '(other text)')
    return '(not a value)'
kinds, first, examples = Counter(), Counter(), []
for rid, why, steps in report['wrongOtherNames']:
    p, row = where[rid]; d = pack(p); words = re.findall(r'\S+', say[rid])
    known = {}
    for a in range(len(words)):
        for b in range(a+1, min(len(words), a+7)+1):
            t = ' '.join(words[a:b])
            for x in {t, t.strip('.,;:!?"“”()'), t.rstrip('.,;:!?')}: known[seed('v'+x)] = x
    node = d['ops'].index('tool.draw-node')
    names = [text(d, row, s[2][0], known) for s in steps if s[1] == node]
    first[why.split(' ->')[0]] += 1
    for pos, op, args, got, chosen in steps:
        if op != node or got != op or chosen[0] == args[0]: continue
        want, have = text(d, row, args[0], known), text(d, row, chosen[0], known)
        low = lambda x: x.lower()
        if low(have) == low(want): k = 'the same name, another mention'
        elif low(have) in map(low, names): k = 'another name the request asks for (order)'
        elif any(low(have) in low(n) or low(n) in low(have) for n in names if not n.startswith('(')): k = 'part of a name, or a name with extra words'
        else: k = 'not a name'
        kinds[k] += 1
        if len(examples) < show and k in ('not a name', 'part of a name, or a name with extra words'): examples.append((k, say[rid][:150], want, have))
u = report['otherNames']
print(f"{report['folder']} copies {report['copies']} share {report['share']}/8 seed {report['seed']}: right with other names {u['exact']} of {u['requests']}, steps {report['steps']}")
print('first mistake in a wrong request:', dict(first.most_common(8)))
print('wrong name of a new node, tool right:', dict(kinds.most_common()))
for e in examples: print('  ', e)

# Which requests fail: by the kind of names they use. The test sample is drawn again exactly as memorise.py draws it.
import hashlib
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
rows = []
for p in sorted(str(p.relative_to(runs)) for p in folder.glob('pack-*') if p.is_dir()):
    for l in (runs/p/'input4.jsonl').open():
        r = json.loads(l); k = int(r['id'][len(r['parent'])+1:].split('-')[0])
        if part(r['parent']) % 12 and part('share'+r['parent']) % 8 < report['share'] and k >= report.get('test', report['copies']): rows.append(r['id'])
sample = [rows[k] for k in np.random.default_rng(163).permutation(len(rows))[:3000]]
bad = {rid: steps for rid, _, steps in report['wrongOtherNames']}
assert len(sample) == report['renamedRows'] and set(bad) <= set(sample)
names = {}
for p in folder.glob('rows-*.jsonl'):
    for l in p.open():
        r = json.loads(l)
        names[r['id']] = [re.sub(r'_([0-9a-f]{2})', lambda m: chr(int(m[1], 16)), c['args'][a][8:]) for c in r['calls'] for a in ('name', 'query')
                          if str(c['args'].get(a, '')).startswith('literal.')]
def kind(rid):
    n = names[rid]
    if not n: return 'no name in the program'
    if any(re.search(r'\d', x) for x in n): return 'a name with a number'
    if any(x == x.lower() for x in n): return 'a name without a capital'
    if any(' ' in x for x in n): return 'capitals, a name of several words'
    return 'capitals, one word each'
tally = Counter(); right = Counter()
for rid in sample: tally[kind(rid)] += 1; right[kind(rid)] += rid not in bad
print('by the names in the request:', {k: f'{right[k]} of {tally[k]} ({100*right[k]//tally[k]}%)' for k in sorted(tally)})

# A different order of the new nodes, or another mention of the same name, leaves the drawing right.
only = 0
for rid, why, steps in report['wrongOtherNames']:
    p, row = where[rid]; d = pack(p); words = re.findall(r'\S+', say[rid]); known = {}
    for a in range(len(words)):
        for b in range(a+1, min(len(words), a+7)+1):
            t = ' '.join(words[a:b])
            for x in {t, t.strip('.,;:!?"“”()'), t.rstrip('.,;:!?')}: known[seed('v'+x)] = x
    node = d['ops'].index('tool.draw-node'); wanted = [text(d, row, s[2][0], known).lower() for s in steps if s[1] == node]
    fine = True
    for pos, op, args, got, chosen in steps:
        if got != op: fine = False
        elif op == node: fine &= args[0] == chosen[0] or (text(d, row, chosen[0], known).lower() in wanted and not text(d, row, chosen[0], known).startswith('('))
        else: fine &= all(a < 0 or a == c for a, c in zip(args, chosen))
    only += fine
print(f"right, or wrong only in the order of the new nodes: {u['exact']+only} of {u['requests']} ({100*(u['exact']+only)//u['requests']}%)")
