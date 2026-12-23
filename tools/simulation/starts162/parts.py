"""A drawing judged by its steps, not as all or nothing.
usage: parts.py CASES.jsonl NAME=RESULT.json [NAME=RESULT.json ...]
RESULT.json is the table written by evaluate.sh. A step is one node or one arrow that the expected drawing adds to
the starting one or takes away from it.
  succeeded  the requested step is on the drawing
  ignored    the requested step is missing and nothing stands in its place
  wrong      something else was done: a node or an arrow that was not asked for (a wrong name and a reversed
             arrow are of this kind), or a part of the starting drawing that is gone
The three shares add up to 100. Score = succeeded - wrong: 0 for doing nothing, 100 for a perfect drawing, below 0
when more is spoilt than done. An ignored step costs nothing more than the missing point."""
import json, re, sys
norm = lambda s: re.sub(r'^(the|a|an) ', '', (s or '?').lower().strip())
def steps(case, row):
    old, was, nodes, arrows = case; got, links = set(row['got']), set(row['links'])
    done = ignored = wrong = 0
    for start, want, now in ((old, nodes, got), (was, arrows, links)):
        add, drop = want-start, start-want
        made = len(add & now)+len(drop-now); missing = len(add-now)+len(drop & now)
        unasked = len(now-start-want); lost = len((start & want)-now)
        done += made; wrong += unasked+lost
        # A wrong name or a reversed arrow stands in the place of a requested step: that step is wrong, not ignored.
        ignored += missing-min(len(add-now), unasked)
    return done, ignored, wrong
def table(cases, results):
    yield '| Model | steps | succeeded | ignored | wrong | score | whole drawings |'
    yield '| --- | ---: | ---: | ---: | ---: | ---: | ---: |'
    for name, rows in results:
        assert {r['id'] for r in rows} == set(cases), name
        d = i = w = whole = 0
        for r in rows:
            a, b, c = steps(cases[r['id']], r); d += a; i += b; w += c; whole += not b and not c
        t = d+i+w; pct = lambda x: round(100*x/t)
        yield f'| {name} | {t} | {pct(d)}% | {pct(i)}% | {pct(w)}% | {pct(d)-pct(w)} | {whole} of {len(rows)} |'
def read(path):
    cases = {}
    for l in open(path):
        q = json.loads(l); edge = lambda e: '>'.join(map(norm, e))
        cases[q['id']] = ({norm(n) for n in q['board']['nodes']}, {edge(e) for e in q['board']['edges']}, {norm(n) for n in q['nodes']}, {edge(e) for e in q['edges']})
    return cases
if __name__ == '__main__':
    print('\n'.join(table(read(sys.argv[1]), [(x.split('=', 1)[0], json.load(open(x.split('=', 1)[1]))['rows']) for x in sys.argv[2:]])))
