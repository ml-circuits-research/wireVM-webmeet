"""Use the original development fingerprints. No labels or scores are inspected."""
from contextlib import redirect_stdout
import gzip
import hashlib
from io import StringIO
import json
import os
from pathlib import Path
import runpy
import sys

root = Path(__file__).resolve().parents[2]
data = root.parent / 'sop-llm-dataset/datasets/diagram/linked-dialogues-v1'
dev = root.parent / 'nlu-demo/benchmarks/webmeet/results/continuity/unseen/split.jsonl.gz'
script = root / 'tools/pattern-overlap.py'
sys.argv = [str(script), os.devnull, os.devnull]
with redirect_stdout(StringIO()):
    pattern = runpy.run_path(str(script))['pattern']
def sha(data):
    return hashlib.sha256(data).hexdigest()
def key(text):
    return sha(json.dumps(pattern(text), ensure_ascii=False, separators=(',', ':')).encode())

seen = {json.loads(line)[-1] for line in gzip.open(dev, 'rt')}
verified = data/'verified'
for name, digest in json.loads((verified/'report.json').read_text())['sources'].items():
    assert sha((data/name).read_bytes()) == digest
train = {}
for line in (verified/'verified.jsonl').read_text().splitlines():
    rows = json.loads(line)
    session = rows[0]['session']
    assert all(row['session']==session and row['split']=='train' for row in rows)
    assert session not in train
    train[session] = [key(row['text']) for row in rows]
hits = {name: [i for i,v in enumerate(keys) if v in seen]
        for name,keys in train.items() if seen.intersection(keys)}
print(json.dumps(dict(dev=sha(dev.read_bytes()), pattern=sha(script.read_bytes()),
                      sessions=len(train), rows=sum(map(len,train.values())),
                      matchedTurns=hits, distinctPatterns=len(set().union(*train.values()))),indent=2))
