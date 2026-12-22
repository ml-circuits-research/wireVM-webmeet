"""Count preceding turns directly from the archived training replay."""
import gzip
import hashlib
import json
from pathlib import Path
import sys


root = Path(__file__).resolve().parents[3]
folder = root / 'tests/lineage/simulation/exchanges'
path = root.parent / 'sop-llm-dataset/datasets/common/simulation/batches/exchanges-v1/turns.jsonl.gz'
digest = json.loads((folder / 'training.json').read_bytes())['input4']
raw = gzip.decompress(path.read_bytes())
assert hashlib.sha256(raw).hexdigest() == digest['sha256']
rows = list(map(json.loads, raw.splitlines()))
assert len(rows) == digest['turns'] == 9822
assert all(r['condition'] == 'input4' for r in rows)
assert [r['syntax'] for r in rows[1752:5787]] == [r['syntax'] for r in rows[5787:]]


def count(group):
    requests = [r['turns'].count('user') for r in group]
    replies = [r['turns'].count('assistant') for r in group]
    assert all(n <= m <= n + 1 for n, m in zip(requests, replies, strict=True))
    return {
        'examples': len(group),
        'distinctRequestSyntaxHashes': len({r['syntax'] for r in group}),
        'previousRequests': {n: requests.count(n) for n in range(max(requests) + 1)},
        'noPreviousSpeaker': replies.count(0),
        'openingOnly': requests.count(0) - replies.count(0),
        'withPreviousExchange': len(requests) - requests.count(0),
        'atLeastTenPreviousRequests': sum(n >= 10 for n in requests),
        'maximumPreviousRequests': max(requests),
        'maximumHistoryWires': max(r['history'] for r in group),
    }


result = {
    'ledger': digest['sha256'],
    'profileAnswers': count(rows[:1372]),
    'interruptions': count(rows[1372:1752]),
    'controls': count(rows[1752:5787]),
    'controlsWithPendingQuestion': count(rows[5787:]),
    'all': count(rows),
}
assert result['all']['withPreviousExchange'] == digest['pastRequest']
assert result['all']['openingOnly'] == digest['pastResponse'] - digest['pastRequest']
text = json.dumps(result, indent=2) + '\n'
out = folder / 'depth.json'
if '--check' in sys.argv:
    assert out.read_text() == text
else:
    with out.open('x') as f:
        f.write(text)
