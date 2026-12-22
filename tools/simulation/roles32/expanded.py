"""Prepare the expanded approved training tranche with the original screen and replay."""
from collections import Counter
from pathlib import Path
import sys
import json
import importlib.util
from assemble import root,here,digest

sys.path.append(str(here.parent/'fit31'))
from prepare import prepare,dump
screen_path=root.parent/'nlu-demo/benchmarks/webmeet/scripts/context/fit31/overlap.py'
spec=importlib.util.spec_from_file_location('screen',screen_path)
screen=importlib.util.module_from_spec(spec)
spec.loader.exec_module(screen)
source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31'
folder=root/'runs/roles32/expanded'
files=['accepted.jsonl','subscription/retry/accepted.jsonl','subscription/multiple/accepted.jsonl']
inputs=[]
rows=[]
for name in files:
    path=source/name
    batch=list(map(json.loads,path.read_bytes().splitlines()))
    assert all(q['split']=='train' for q in batch)
    inputs.append(dict(path=name,sha256=digest(path),rows=len(batch),
        speakers=dict(Counter(q['writer'] for q in batch))))
    rows.extend(batch)
assert len({r['id'] for r in rows})==len(rows)
folder.mkdir(parents=True)
screen.train=folder/'train.jsonl'
with screen.train.open('xb') as f:
    for name in files:
        data=(source/name).read_bytes()
        f.write(data if data.endswith(b'\n') else data+b'\n')
dump(folder/'sources.json',dict(inputs=inputs,accepted=digest(screen.train),rows=len(rows)))
sys.argv=[sys.argv[0],str(folder/'overlap.json')]
screen.main()
prepare('input1',screen.train,folder)
