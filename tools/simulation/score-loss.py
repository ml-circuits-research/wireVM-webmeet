"""CPU-only pworker replay of the frozen training objective. No fitting."""
import json
from pathlib import Path
import sys
import numpy as np
import torch
from torch.nn import functional as F
from fit import Batches, ROOT, load_policy, unpack, digest, operation_loss
from mixed import load, order, OBSERVE


@torch.no_grad()
def audit(mode, dest):
    suffix="copied" if mode=="wireVSS" else "sum"
    name=f"{mode}-target-{suffix}"
    archive=ROOT/"models"/mode/"weights/candidates/consensus-v1"/(name+".zip")
    info, state=unpack(archive)
    menu, arrays, _, weights, mask, turns, _=load(mode,"target")
    assert turns==510 and info["dataset"]==menu["dataset"]
    batches=Batches(menu,arrays,"cpu",4)
    model=load_policy(menu,batches,info,state).eval()
    assert info["roles"]==batches.roles
    operations=[menu["ops"].index(key) for key in sorted(OBSERVE)]
    assert all(menu["slots"][o][1]=="score" for o in operations)
    alternatives=torch.tensor(operations, dtype=torch.long)
    records=[]
    for number,idx in enumerate(order(0,len(batches.lens),turns)):
        indices=np.concatenate([np.arange(batches.before[t],batches.before[t]+batches.actions[t]) for t in idx])
        encoding,ids,types,batch,gold=batches.batch(idx)
        assert np.array_equal(gold.numpy(),arrays["gold"][indices])
        targets=gold[:,2]
        table=model.embed(*encoding)
        ops,pointers=model(table,ids,types,batch,gold[:,1],targets)
        cost=operation_loss(ops,targets,torch.tensor(mask[indices]),alternatives)
        pointers=F.cross_entropy(pointers.flatten(0,1),gold[:,3:].flatten(),ignore_index=-1,reduction="none").view(len(gold),-1)
        assert torch.isfinite(cost).all() and torch.isfinite(pointers).all()
        for i,j in enumerate(indices):
            op=targets[i].item()
            score=op in operations
            assert score==(gold[i,0].item()<turns and menu["ops"][op] in OBSERVE)
            records.append(dict(id=int(j),turn=int(gold[i,0]),batch=number,decisions=len(indices),
                                op=menu["ops"][op],weight=float(weights[j]),exact=bool(mask[j]),
                                operation=float(cost[i]),arguments=pointers[i].tolist(),
                                score=float(pointers[i,1]) if score else None))
        if number%40==0:print(name,number,flush=True)
    records.sort(key=lambda r:r["id"])
    assert list(range(13972))==[r["id"] for r in records]
    assert sum(r["score"] is not None for r in records)==1325
    dest.mkdir(exist_ok=True,parents=True)
    file=dest/(name+".jsonl")
    with file.open("x") as f:
        for row in records:f.write(json.dumps(row,separators=(",",":"))+"\n")
    with (dest/(name+".json")).open("x") as f:
        json.dump(dict(name=name,weights=digest(archive),training=info["simulation"]["trainingRecords"],
                       code=digest(Path(__file__)),raw=digest(file),torch=torch.__version__,
                       batchOrder=0,device="cpu",decisions=len(records)),f,indent=2)
        f.write("\n")


if __name__=="__main__":
    torch.set_num_threads(1)
    for mode in ("toolVSS","wireVSS"):
        audit(mode,Path(sys.argv[1]))
