"""Offline counts of exact wording and initial worlds in the joint100 training material."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
from statistics import median
import gzip
import json
import sys

root = Path(__file__).resolve().parents[2]
lineage = root/'tests/lineage/simulation'
batches = root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
expected = json.loads((lineage/'training-lengths-100.json').read_bytes())['hashes']
hashes = {}
def read(path, compressed=False):
    raw = path.read_bytes()
    hashes[str(path.relative_to(root.parent))] = sha256(raw).hexdigest()
    return list(map(json.loads,(gzip.decompress(raw) if compressed else raw).splitlines()))

cohorts = []
for key in expected:
    path = batches/key/'records.jsonl.gz'
    rows = read(path,True)
    assert sha256(gzip.decompress(path.read_bytes())).hexdigest() == expected[key]
    assert all(s['accepted'] and s['split']=='train' for s in rows)
    cohorts.append(rows)

def describe(rows):
    sizes = [len(s['turns']) for s in rows]
    t = [t for s in rows for t in s['turns']]
    return dict(visitors=len({s['visitor'] for s in rows}),fragments=len(rows),replies=len(t),
        exactStrings=len({r['say'] for r in t}),withOpenQuestion=sum(bool(r['open']) for r in t),
        byReplies=dict(sorted(Counter(sizes).items())),median=median(sizes),longest=max(sizes))

def exposure(turns):
    assert all(t['split']=='train' for t in turns)
    draw = [t for t in turns if 'tool.draw-' in t['calls']]
    return dict(turns=len(turns),exactStrings=len({t['text'] for t in turns}),draw=len(draw),
        drawStrings=len({t['text'] for t in draw}),byDrawSource=dict(Counter(t['source'] for t in draw)))

first = [s for group in cohorts[:3] for s in group]
all_profiles = [s for group in cohorts for s in group]
sample = read(root/'runs/lexical-v1/rehearsal.jsonl')
rehearsal = [t for s in sample for t in s if t.get('example')!='context']
insertions = read(root/'runs/interleaved-sources/cases.jsonl')
ledger = read(lineage/'interleaved/interleaved.jsonl')
assert len(ledger)==len(insertions)==229
assert len(sample)==2048 and len(rehearsal)==4035
for group,row in zip(insertions,ledger):
    assert all(group[k]==row[k] for k in ('source','at','codes'))
interruptions = [t for s in insertions for t in s['commands']]
all_turns = rehearsal*2+interruptions
inv = json.loads((lineage/'program-inventory.json').read_bytes())['interleaved']['all']
assert len(all_turns)+describe(first)['replies']==inv['total']==9822
assert exposure(all_turns)['draw']==inv['drawing']==inv['drawingOnly']==4655
out = dict(scope='train only, joint100 adaptation. Texts compared byte for byte without normalisation.',
    hashes=hashes,consensus=describe(cohorts[0]),tables16=describe(first[len(cohorts[0]):]),
    tables100=describe(all_profiles[len(cohorts[0]):]),interleaved=dict(profile=describe(first),
    rehearsalOnce=exposure(rehearsal),interruptions=exposure(interruptions),nonInterview=exposure(all_turns)),
    scoreProjectionPool=describe(all_profiles))
result = json.dumps(out,indent=2)+'\n'
target = lineage/'exposure22.json'
if '--check' in sys.argv:
    assert target.read_text()==result
else:
    with target.open('x') as f:
        f.write(result)
