"""How much of what was asked is on the drawing, and how much is there that nobody asked for.
usage: parts.py CASES.jsonl NAME=RESULT.json [NAME=RESULT.json ...]
RESULT.json is the table written by evaluate.sh. A part is one node or one arrow that the expected drawing adds to the starting one or takes away from it.
Counted over all requests:  done: requested parts that are on the drawing;  unasked: nodes and arrows that were
added without being asked, a reversed arrow included;  lost: nodes and arrows of the starting drawing that are gone.
Per request:  whole: the drawing is exactly the expected one;  most: at least 4 of 5 requested parts and nothing
unasked or lost;  nothing: no requested part at all."""
import json, re, sys
norm = lambda s: re.sub(r'^(the|a|an) ', '', (s or '?').lower().strip())
cases = {}
for l in open(sys.argv[1]):
    q = json.loads(l); old = {norm(n) for n in q['board']['nodes']}; was = {'>'.join(map(norm, e)) for e in q['board']['edges']}
    cases[q['id']] = (old, was, {norm(n) for n in q['nodes']}, {'>'.join(map(norm, e)) for e in q['edges']})
print('| Model | requested parts done | unasked parts | lost parts | drawing whole | at least 4 of 5 parts, nothing unasked | no part at all |')
print('| --- | ---: | ---: | ---: | ---: | ---: | ---: |')
for item in sys.argv[2:]:
    name, path = item.split('=', 1); rows = json.load(open(path))['rows']; t = dict(asked=0, done=0, unasked=0, lost=0, whole=0, most=0, nothing=0)
    assert {r['id'] for r in rows} == set(cases), path
    for r in rows:
        old, was, nodes, arrows = cases[r['id']]; got, links = set(r['got']), set(r['links'])
        # Asked: what the expected drawing adds to the starting one, and what it takes away from it.
        add = (nodes-old, arrows-was); drop = (old-nodes, was-arrows); now = (got, links); start = (old, was)
        asked = sum(map(len, add))+sum(map(len, drop))
        done = sum(len(a & n) for a, n in zip(add, now))+sum(len(d-n) for d, n in zip(drop, now))
        unasked = len(got-old-nodes)+len(links-was-arrows); lost = len((old & nodes)-got)+len((was & arrows)-links)
        t['asked'] += asked; t['done'] += done; t['unasked'] += unasked; t['lost'] += lost
        t['whole'] += asked == done and not unasked and not lost
        t['most'] += done >= .8*asked and not unasked and not lost
        t['nothing'] += done == 0 and asked > 0
    n = len(rows); pct = lambda a, b: f'{a} of {b} ({round(100*a/max(1, b))}%)'
    print(f"| {name} | {pct(t['done'], t['asked'])} | {t['unasked']} | {t['lost']} | {pct(t['whole'], n)} | {pct(t['most'], n)} | {pct(t['nothing'], n)} |")
