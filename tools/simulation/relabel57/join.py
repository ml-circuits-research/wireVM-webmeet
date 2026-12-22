"""Link the two remaining archived training sources to actual records and supported calls."""
import json
from pathlib import Path
import hashlib
from collections import defaultdict
import sys

root = Path(__file__).resolve().parents[3]
folder = Path(sys.argv[1])
data = root / 'runs'
schedule = json.loads((root / 'tests/lineage/simulation/relabel54/schedule.json').read_bytes())
sha = lambda x: hashlib.sha256(x.encode()).hexdigest()
compact = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
def load(name):
    path = data / name / 'input4.jsonl'
    assert hashlib.sha256(path.read_bytes()).hexdigest() == schedule['sources'][name]['trace']
    return list(map(json.loads, path.open()))

source = defaultdict(set)
for line in (data / 'lexical-v1/rehearsal.jsonl').open():
    for row in json.loads(line):
        assert row['split'] == 'train'
        source[row['syntax']].add(row['text'])
for line in (data / 'interleaved-sources/cases.jsonl').open():
    for row in json.loads(line)['commands']:
        assert row['split'] == 'train'
        source[row['syntax']].add(row['text'])
exchanges = iter(load('bound54/exchanges-v1'))
retained = 0
with (folder / 'references.jsonl').open('x') as output:
    for i, line in enumerate((folder / 'exchanges-v1.jsonl').open()):
        replay = json.loads(line)
        detail = replay.pop('source57')
        if replay['relabel'].get('reason'):
            continue
        original = next(exchanges)
        assert original == replay, i
        retained += 1
        assert sha(detail['syntax']) == original['syntax']
        assert sha(compact(detail['calls'])) == original['relabel']['originalLabels']
        if original['relabel'].get('bindings'):
            (utterance,) = source[detail['syntax']]
            detail.update(say=utterance, i=i, index54=retained-1, audit=original['relabel'])
            output.write(compact(detail)+'\n')
assert next(exchanges, None) is None
print('Matched exchanges', retained)
count = 0
for record, trace in zip(map(json.loads, (folder / 'interrupted39.jsonl').open()), load('interrupted39'), strict=True):
    assert record['id'] == trace['doc']
    turn = record['answer']
    assert sha(turn['syntax']) == trace['input'] and sha(turn['say']) == trace['message']
    assert sha(compact(turn['calls'])) == trace['labels']
    ids = {o['id'] for o in record['drawing']['scene']['objects']}
    assert len(ids) == 1
    assert all(c['type'] != 'tool.draw-find' and not ids.intersection(c['args'].values()) for c in turn['calls'])
    assert all(c['type'].startswith('tool.profile-') for c in turn['calls'])
    count += 1
print('Matched interruptions with no lookup or pre-existing object reference', count)
