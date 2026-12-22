"""Encode repaired targets and live openings in their original conversations."""
from pathlib import Path
import numpy as np
import sys, subprocess, json, hashlib
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'relabel54'))
from pack import pack,header
folder=Path(sys.argv[1])
lane,lanes=map(int,sys.argv[3:5])
directory=Path(sys.argv[2])/('changed-'+str(lane))
directory.mkdir(exist_ok=False,parents=True)
memory=[]
lines=(folder/'changes.jsonl').read_bytes().splitlines(keepends=True)[lane::lanes]
path=directory/'input4.jsonl'
with subprocess.Popen(['node',here/'encode.mjs',path],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True) as child:
    head=header(child)
    batch=pack(child,head,list(map(json.loads,lines)),memory=memory,retain_atoms=True)
    child.stdin.close()
    assert not child.wait()
assert len(memory)==len(lines)
batch['memory']=np.array(memory,dtype=np.int64)
np.savez_compressed(directory/'input4.npz',**batch)
meta=dict(menu=head['config'],input='input4',source='replay',rows=len(memory),
          trace=hashlib.sha256(path.read_bytes()).hexdigest(),accepted=hashlib.sha256(b''.join(lines)).hexdigest())
(directory/'input4.json').write_text(json.dumps(meta))
print('Rebuilt',lane,len(memory))
