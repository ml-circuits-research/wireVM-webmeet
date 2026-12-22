"""Join flagged ledger entries to their original text, board, reading and calls."""
from pathlib import Path
import json
import gzip
import hashlib
import sys

root = Path(__file__).resolve().parents[3]
folder = Path(sys.argv[1])
out = root / 'tests/lineage/simulation/relabel57'
review = json.loads((out / 'review.json').read_text())
batch = root.parent / 'sop-llm-dataset/datasets/common/simulation/batches'
compact = lambda x: json.dumps(x, separators=(',', ':'), ensure_ascii=False)
sha = lambda x: hashlib.sha256(compact(x).encode()).hexdigest()

def source(key):
    if key == 'conversationPlans38/flows':
        for item in map(json.loads, gzip.open(batch / key / 'records.jsonl.gz')):
            if not item['accepted']:
                continue
            previous = item['initial']
            for i, turn in enumerate(item['turns']):
                yield dict(id=item['id']+'#'+str(i), scene=previous['scene'], focus=previous['focus'],
                           say=turn['say'], syntax=turn['syntax'], calls=turn['calls'],
                           axis=item.get('axisFirst'),prior=[dict(syntax=t['syntax'],calls=t['calls']) for t in item['turns'][:i]])
                previous = turn['after']
    else:
        path = root / 'runs' / ('stories35' if key=='stories35/scene' else key.split('/')[1]) / 'scene.jsonl'
        for row in map(json.loads, path.open()):
            assert row['split']=='train'
            yield {k:row.get(k,'') for k in ['id','scene','focus','say','syntax','calls']}

rows = []
for key, exclusions in review.items():
    wanted = {r['id'] for r in exclusions.values()}
    docs = {r['id']:r for r in source(key) if r['id'] in wanted}
    for i, rec in exclusions.items():
        r = docs[rec['id']]
        assert sha(r['calls'])==rec['originalLabels']
        rows.append(dict(key=key,i=int(i),**r))
checks = {r['i']:r for r in map(json.loads,gzip.open(out/'exchanges.jsonl.gz')) if r['issues']}
for row in map(json.loads,(folder / 'references.jsonl').open()):
    if row['i'] in checks:
        assert sha(row['calls'])==checks[row['i']]['labels']
        rows.append(dict(key='exchanges-v1', id='exchange-'+str(row['i']), **row))
data=''.join(compact(r)+'\n' for r in rows)
print('Repair requests',len(rows))
file = folder / 'repairs.jsonl'
if file.exists():
    assert file.read_text() == data
else:
    with file.open('x') as f:
        f.write(data)
