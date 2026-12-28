"""judge-pairs.py PAIRS.jsonl WORK [--count 300] [--prepare-only]: prepare blind judge packets (for pworker) or tally completed judge-*.txt replies.

PAIRS is what measure-talk.mjs writes with --out-pairs: a message, optional context (prevMessage, drawn, known), reply a and reply b in random order;
who wrote which stands in PAIRS.key.jsonl, read only when tallying answers. Fifty pairs go to a packet.
Does NOT spawn external agy CLI subprocesses directly (AGENTS.md); submit packets in WORK/packets/ through pworker or place answers in WORK/judge-XX.txt."""
import collections, json, random, sys
from pathlib import Path
arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
pairs, work = Path(sys.argv[1]), Path(sys.argv[2]).resolve()
work.mkdir(parents=True, exist_ok=True)
(work / 'packets').mkdir(exist_ok=True)
P = [json.loads(l) for l in pairs.open()]
for n, p in enumerate(P): p['n'] = f'p{n:04d}'
key = [json.loads(l) for l in pairs.with_name(pairs.stem + '.key.jsonl').open()]
assert [p['id'] for p in P] == [k['id'] for k in key]
take = [p for p in P if (p['a'] or '').strip() != (p['b'] or '').strip()][:int(arg('--count', '300'))]
rule = '''A visitor of a drawing page chats with its assistant between requests. Below are messages of visitors, each with optional context (prevMessage, drawn status, known visitor facts, and each assistant's own previous reply prevA / prevB) and two replies, a and b, by two assistants.
Judge each reply by itself, as a visitor would read it:
- fits: 2 it answers what was said, 1 it is so general that it would stand after anything, 0 it is beside the point, wrong, or not good English
- on: 2 it makes one want to say more (a question, a thought or an offer that belongs to what was said), 1 it leaves the door open, 0 it ends the talk
- bad: "" or, in at most six words, what is wrong: it claims something nobody said, repeats the message back, repeats its own prevA/prevB, ignores its own prior question, asks what was just told, gives advice, is cold about something sad
and then better: "a", "b" or "same", the one that you would rather have got.
Length and politeness are no merit by themselves. Neither letter stands for the same assistant from message to message.
Answer with one JSON object a line and nothing else (no tool, no file, no plan), for every message, in order:
{"n":"p0001","a":{"fits":2,"on":1,"bad":""},"b":{"fits":1,"on":0,"bad":""},"better":"a"}
'''
jobs = [(i, take[i * 50:(i + 1) * 50]) for i in range((len(take) + 49) // 50)]
for i, rows in jobs:
    pkt = work / 'packets' / f'packet-{i:02d}.txt'
    lines = []
    for p in rows:
        item = {'n': p['n'], 'message': p['message'], 'a': p['a'], 'b': p['b']}
        if p.get('context'):
            ctx = p['context']
            item['context'] = {k: ctx[k] for k in ('prevMessage', 'prevA', 'prevB', 'drawn', 'known') if ctx.get(k)}
        lines.append(json.dumps(item, ensure_ascii=False))
    pkt.write_text(rule + '\n' + '\n'.join(lines) + '\n', encoding='utf-8')
print(f'wrote {len(jobs)} packets ({len(take)} differing pairs) in {work / "packets"}')
if '--prepare-only' in sys.argv:
    sys.exit(0)
who = {p['n']: k for p, k in zip(P, key)}; by = {p['n']: p for p in P}
T = {w: collections.Counter() for w in ('today', 'smallTalk')}; better = collections.Counter(); seen = []
for i, rows in jobs:
    f = work / f'judge-{i:02d}.txt'
    for l in f.open() if f.exists() else []:
        try: d = json.loads(l.strip())
        except ValueError: continue
        k = who.get(d.get('n'))
        if not k: continue
        for s in 'ab':
            c = T[k[s]]; v = d[s]; c['replies'] += 1; c['fits'] += v['fits'] == 2; c['general'] += v['fits'] == 1; c['beside'] += v['fits'] == 0; c['carries on'] += v['on'] == 2; c['ends'] += v['on'] == 0; c['bad'] += bool(v.get('bad'))
        w = k.get(d['better'], 'same'); better[w] += 1; seen.append((d, k))
if not seen:
    print('no completed judge-*.txt files found yet')
    sys.exit(0)
for w, c in T.items(): print(w, {q: f'{100 * v / max(1, c["replies"]):.0f}%' for q, v in c.items() if q != 'replies'}, c['replies'])
print('better', dict(better))
random.seed(1)
for d, k in random.sample(seen, min(12, len(seen))):
    p = by[d['n']]; print(json.dumps({'message': p['message'][:160], k['a']: p['a'], k['b']: p['b'], 'better': k.get(d['better'], 'same'), 'bad': {k[s]: d[s]['bad'] for s in 'ab'}}, ensure_ascii=False))
