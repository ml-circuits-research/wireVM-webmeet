"""Rebuild archived exchange tensors through the original chronological replay."""
from pathlib import Path
import numpy as np
import os, sys, subprocess, json
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'relabel54'))
from pack import corpus,pack,header
os.environ.update(RELABEL54='bind',TRAIN58=sys.argv[1])
directory=Path(sys.argv[2])
directory.mkdir(exist_ok=False,parents=True)
memory=[]
cmd=['node',here.parent/'encode.mjs','wireVSS','frozen','interleaved','','input4',directory/'rows.jsonl']
with subprocess.Popen(cmd,stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
    head=header(child)
    batch=pack(child,head,corpus('exchanges-v1'),memory=memory,retain_atoms=True)
    child.stdin.close()
    assert not child.wait()
assert len(memory)==9822
batch['memory']=np.array(memory,dtype=np.int64)
np.savez_compressed(directory/'batch.npz',**batch)
(directory/'menu.json').write_text(json.dumps(head['config']))
print('Rebuilt',len(memory))
