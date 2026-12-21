"""Count packed positions after the last call, including the STOP decision."""
import json
from pathlib import Path
from hashlib import file_digest
import numpy as np

def report(folder):
    m=json.loads((folder/'manifest.json').read_bytes())
    def array(name):
        path=folder/(name+'.npy')
        with path.open('rb') as f:assert file_digest(f,'sha256').hexdigest()==m['arrays'][name]
        return np.load(path,mmap_mode='r')
    train=~array('dev')
    positions=array('lens')[train]
    decisions=np.bincount(array('gold')[:,0])[train]
    return dict(source=m['menu']['dataset'],experiment=m['recipe']['experiment'],hashes={n:m['arrays'][n] for n in ['dev','lens','gold']},
                n=len(positions),positions=np.bincount(positions).tolist(),calls=np.bincount(decisions-1).tolist(),
                percentiles={str(q):float(np.percentile(positions,q)) for q in [0,50,90,95,99,100]})
base=Path(__file__).resolve().parents[2]/'runs/editor-verified-prep-v1'
print(json.dumps({k:report(base/k) for k in ['wireVSS','toolVSS']},indent=2))
