"""Count the original transfer panel's goal outcomes by position, with no rescoring."""
from collections import Counter
from pathlib import Path
import gzip
import json
import hashlib

root = Path(__file__).resolve().parents[3] / 'tests/lineage/simulation'
dest = root / 'relabel54/goals.json'
result = {}
ids = None
for mode in ('toolVSS', 'wireVSS'):
    base = root / 'lookup41' / f'{mode}-relabel54-transfer'
    raw = gzip.decompress(base.with_suffix('.jsonl.gz').read_bytes())
    report = json.loads(base.with_suffix('.json').read_bytes())
    assert hashlib.sha256(raw).hexdigest() == report['raw']
    rows = list(map(json.loads, raw.splitlines()))
    identity = [(r['id'], r['parent'], r['syntax'], len(r['base']['steps'])) for r in rows]
    ids = ids or identity
    assert identity == ids
    groups = {}
    for count in (1, 2, 3):
        sample = [r['base'] for r in rows if len(r['base']['steps']) == count]
        expected = report['totals'][f'base/goals-{count}']
        # The frozen scorer awards no subgoals on an error or a pending clarification.
        # Keep flags.succeeded as the authority even if part of a scene changed.
        for row in sample:
            assert row['flags']['succeeded'] in (0, sum(row['steps']))
        credited = [r['steps'] if r['flags']['succeeded'] else [False] * count for r in sample]
        bits = Counter(''.join('1' if s else '0' for s in seq) for seq in credited)
        hits = [sum(seq[i] for seq in credited) for i in range(count)]
        assert sum(hits) == expected['succeeded']
        assert len(sample) == expected['n']
        exact = sum(r['flags']['pass'] for r in sample)
        assert exact == expected['pass']
        groups[count] = dict(n=len(sample), goalHits=hits, combinations=bits, exact=exact)
    result[mode] = dict(weights=report['weights'], source=report['raw'], groups=groups)
    print(mode, groups)
text = json.dumps(result, indent=2) + '\n'
if dest.exists():
    assert text == dest.read_text()
else:
    with dest.open('x') as f:
        f.write(text)
