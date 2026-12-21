"""Select whole, verified training sessions once, before measuring lexical transfer."""
from pathlib import Path
import hashlib,json,random,sys
from collections import Counter
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'models'))
from common.training.data import training_groups,PIN

def choose():
    rng=random.Random(731)
    population=0
    sample=[]
    for g in training_groups(['profiling','knowledge','diagram'],splits=('train',)):
        if g[0]['source'] in PIN['weak_labels']:continue
        n=sum(r.get('example')!='context' for r in g)
        if not n:continue
        population+=n
        # Reservoir sample by whole session. Keep context-only turns in the prefix.
        if len(sample)<2048:sample.append(g)
        else:
            k=rng.randrange(1+choose.seen)
            if k<len(sample):sample[k]=g
        choose.seen+=1
    assert population==672557
    return sample
choose.seen=0
if __name__=='__main__':
    sample=choose()
    out=Path(sys.argv[1])
    out.mkdir(exist_ok=True,parents=True)
    payload=''.join(json.dumps(g,ensure_ascii=False,separators=(',',':'))+'\n' for g in sample).encode()
    stats=dict(population=672557,seed=731,eligibleSessions=choose.seen,sampledSessions=len(sample),
               sha256=hashlib.sha256(payload).hexdigest(),turnsBySource=Counter(
                   r['source'] for g in sample for r in g if r.get('example')!='context'))
    with (out/'rehearsal.jsonl').open('xb') as f:f.write(payload)
    with (out/'rehearsal.json').open('x') as f:json.dump(stats,f,indent=2)
    print(stats,flush=True)
