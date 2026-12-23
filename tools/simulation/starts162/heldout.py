"""Cases from the written requests of starts162 that no fit ever trains on (one in twelve), with names filled in.
usage: heldout.py OUT.jsonl
A development set: its failures are read. Each case has the drawing before, the messages, and the drawing after as
the writer declared it: nodes, arrows, and the colours and shapes that change. Requests that change a size, or that
can only be answered with a question, are left out: the final drawing does not show them."""
from pathlib import Path
import hashlib, json, random, re, sys
batch = Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/starts162'
part = lambda p: int(hashlib.sha256(p.encode()).hexdigest()[:8], 16)
families = [[x for x in json.loads(l)['labels'] if not re.search(r'\d', x)] for l in (batch/'names.jsonl').open()]
# A message that a fit has executed word for word, such as a short one without a name, is not a test.
import gzip
clean = lambda t: re.sub(r'\s+', ' ', t).strip().lower()
taught = {clean(json.loads(l)['say']) for p in (batch/'episodes').glob('*.gz') for l in gzip.open(p, 'rt')}
out = []
for f in sorted((batch/'authored').glob('*.jsonl')):
    for l in f.open():
        r = json.loads(l)
        if part('starts162-'+r['id']) % 12: continue
        rng = random.Random('heldout/'+r['id']); pool = []
        for label in rng.sample(rng.choice([x for x in families if len(x) >= 10]), 10):
            if not any(label.lower() in x.lower() or x.lower() in label.lower() for x in pool): pool.append(label)
        if 'turns' in r:
            board, turns = r['board'], [[(s['text'], s['do']) for s in t] for t in r['turns']]
        else:
            board = dict(nodes=r['board'], edges=[])
            turns = [[(r['text'], [['node', n] for n in r['nodes']]+[['arrow', *e] for e in r['edges']])]]
        letters = sorted({*board['nodes'], *re.findall(r'\{([A-H])\}', ''.join(t for turn in turns for t, _ in turn))})
        if len(letters) > len(pool): continue
        name = dict(zip(letters, pool)); fill = lambda s: re.sub(r'\{([A-H])\}', lambda m: name[m[1]], s)
        nodes = [name[k] for k in board['nodes']]; edges = [[name[a], name[b]] for a, b in board['edges']]
        colours, shapes, ok, ops = {}, {}, True, 0
        for turn in turns:
            for _, do in turn:
                for op, a, *rest in do:
                    ops += 1; b = rest[0] if rest else None
                    if op == 'node': nodes.append(name[a])
                    elif op == 'arrow': edges.append([name[a], name[b]])
                    elif op == 'colour': colours[name[a]] = b
                    elif op == 'shape': shapes[name[a]] = b
                    elif op == 'rename':
                        old, new = name[a], name[b]; nodes[nodes.index(old)] = new; edges = [[new if x == old else x for x in e] for e in edges]
                        for d in (colours, shapes):
                            if old in d: d[new] = d.pop(old)
                        name[a] = new
                    elif op == 'delete':
                        gone = name[a]; nodes.remove(gone); edges = [e for e in edges if gone not in e]; colours.pop(gone, None); shapes.pop(gone, None)
                    else: ok = False        # a size, or a question back to the person
        if not ok or any(clean(''.join(fill(t) for t, _ in turn)) in taught for turn in turns): continue
        out.append(dict(id='h-'+r['id'], group=('several messages' if len(turns) > 1 else 'one message')+(', five nodes or more' if len(nodes) >= 5 else ''),
                        board=dict(nodes=[name[k] for k in board['nodes']], edges=[[name[a], name[b]] for a, b in board['edges']]),
                        turns=[''.join(fill(t) for t, _ in turn) for turn in turns], nodes=nodes, edges=edges, colours=colours, shapes=shapes))
Path(sys.argv[1]).write_text(''.join(json.dumps(c, ensure_ascii=False)+'\n' for c in out))
from collections import Counter
print(len(out), dict(Counter(c['group'] for c in out)))
