"""Recreate saved training conversations in their original order. Do not rerun predictions."""
from pathlib import Path
import json
import os
import sys
import subprocess

here=Path(__file__).resolve().parent
root=here.parents[2]
sys.path.insert(0,str(here.parent/'relabel54'))
from pack import corpus
os.environ.update(RELABEL54='bind', TRAIN58=sys.argv[1], FIT_SAMPLE70='1')
folder=Path(sys.argv[2])
folder.mkdir(parents=True,exist_ok=True)
raw=folder/'exchange-replay.jsonl'
cmd=['node',here.parent/'encode.mjs','wireVSS','frozen','interleaved','','input4',raw]
if not raw.exists():
    with subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.DEVNULL,text=True,cwd=root) as child:
        for i,group in enumerate(corpus('exchanges-v1')):
            child.stdin.write(json.dumps(group,separators=(',',':'))+'\n')
            if i%250==0:print('Group',i)
        child.stdin.close()
        assert child.wait()==0
target='trunk59/s1/bound54-exchanges-v1'
wanted=json.loads((root/'tests/lineage/simulation/train70/sample-trunk59.json').read_bytes())
indices={r['row'] for r in wanted['rows'] if r['source']==target}
training=(root/'runs'/target/'input4.jsonl')
rows=(r for r in map(json.loads,raw.open()) if not r['relabel'].get('reason'))
with (folder/'exchanges.jsonl').open('x') as out:
    for i,(row,original) in enumerate(zip(rows,map(json.loads,training.open()),strict=True)):
        state=row.pop('fit70',None)
        assert row==original,i
        if i in indices:
            assert state
            out.write(json.dumps(dict(row=i,**state),separators=(',',':'))+'\n')
print('Exchanges',len(indices))
