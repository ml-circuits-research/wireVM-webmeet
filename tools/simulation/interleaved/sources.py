"""Materialize only the train split. The checked-in ledger holds row hashes and original keys."""
import gzip
import json
from pathlib import Path
from hashlib import sha256
import sys
from collections import Counter
import random

ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/"models"))
from common.training.data import groups, extras, RESERVED
from common.training.data import ROOT as dataset

dest=ROOT/"runs/interleaved-sources"
dest.mkdir(exist_ok=True)
bank=[]
for group in ("008","016"):
    folder=dataset/"datasets/common/simulation/batches"/("tables-v1-"+group)
    b=gzip.decompress((folder/"records.jsonl.gz").read_bytes())
    assert sha256(b).hexdigest()==json.loads((folder/"manifest.json").read_text())["sha256"]
    for s in map(json.loads,b.splitlines()):
        assert s["accepted"] and s["split"]=="train"
        bank.append((s["source"],len(s["turns"])))
assert len(bank)==229 and sum(size for _,size in bank)==862
rng=random.Random(731)
pattern=["D","K","F","DK","KD","DF","FD","KF","FK"]
codes=(pattern*((len(bank)+len(pattern)-1)//len(pattern)))[:len(bank)]
rng.shuffle(codes)
order=[dict(source=src,at=rng.randrange(count),codes=code) for (src,count),code in zip(bank,codes)]
needed=Counter("".join(codes))

# Restrict offline sampling by verified output type only. No text feature or test input.
pool={key:[] for key in needed}
counts=Counter()
def sample(k,r):
    counts[k]+=1
    if len(pool[k])<needed[k]:
        pool[k].append(r)
    else:
        pos=rng.randrange(counts[k])
        if pos<needed[k]:
            pool[k][pos]=r

for g in groups(["train"]):
    if len(g)!=1 or g[0]["example"]=="context":continue
    row=g[0]
    calls=row["calls"]
    if RESERVED.search(calls):continue
    if calls.startswith("@t1 tool.dialog-field subject=$party.user ") and "tool.dialog-write" in calls:
        sample("F", row)
    elif calls.startswith("@t1 tool.draw-") and "tool.dialog-" not in calls:
        sample("D", row)
for g in extras("knowledge",["train"]):
    if len(g)==1 and not RESERVED.search(g[0]["calls"]):sample("K",g[0])
for key,v in pool.items():
    assert len(v)==needed[key]
    rng.shuffle(v)
index=Counter()
for item in order:
    item["commands"]=[]
    for key in item["codes"]:
        row=pool[key][index[key]]
        item["commands"].append(row)
        index[key]+=1
data="".join(json.dumps(r,separators=(",",":"))+"\n" for r in order).encode()
path=dest/"cases.jsonl"
if path.exists():assert path.read_bytes()==data
else:
    with path.open("xb") as f:f.write(data)
print(counts,needed,sha256(data).hexdigest())
