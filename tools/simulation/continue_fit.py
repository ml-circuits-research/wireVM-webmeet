"""One paired CPU pass on the original frozen training traces through pworker."""
import hashlib
import json
import time
import numpy as np
import torch
from fit import ROOT, Batches, digest, unpack, load_policy, loss, pack_weights
from mixed import load, order, OBSERVE, MemoryWireVSS
import unused_axes


def train(mode, ledger, prepare, *, continuation=None, split=False):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    suffix = "sum" if mode == "toolVSS" else "copied"
    family, arm_name = continuation or ("abstain-v1","abstain16")
    if split:
        assert mode=="wireVSS" and continuation==("split-control","control16")
        suffix = "split"
    folder = ROOT/"runs"/family
    folder.mkdir(exist_ok=True,parents=True)
    parent = "latency-v1" if split else "interleaved-v1"
    source = ROOT/"models"/mode/"weights/candidates"/parent/(mode+"-interleaved-"+suffix+".zip")
    info,state = unpack(source)
    source_sha = digest(source)
    assert source_sha == json.loads(source.with_suffix(".json").read_bytes())["sha256"]
    manifest = info["simulation"]
    menu,arrays,memory,weights,mask,turns,tables = load(mode, "interleaved")
    assert manifest["tableShas"] == tables and manifest["interruptDigest"] == arrays["interruptDigest"]
    menu = {**menu, "context":suffix}
    assert menu["dataset"] == info["dataset"] and turns == 1372 and manifest["totalTurns"] == 9822
    ids = [menu["ops"].index(op) for op in sorted(OBSERVE)]
    prior = unused_axes.prefixes(menu, arrays["gold"], ids, mask)
    revised, extra, details = prepare(menu, arrays["gold"], mask, weights, ids, prior, ledger)
    print(mode,details,flush=True)
    original = weights.copy()
    schedule = order(5, manifest["totalTurns"], turns, 4, 380)
    sequence = np.concatenate(schedule).astype("<i8")
    assert sorted(sequence.tolist()) == list(range(manifest["totalTurns"]))
    alternatives = torch.tensor(ids,dtype=torch.long)
    op_mask = torch.from_numpy(mask)
    batches = Batches(menu,arrays,"cpu",4)
    assert batches.lens.max() == manifest["maxPositions"]
    variants = [(arm_name,revised,extra)]
    if continuation is None:
        variants.insert(0,("control16",original,prior))
    else:
        base = ROOT/"models"/mode/"weights/candidates/abstain-v1"/(mode+"-control16-"+("copied" if split else suffix)+".json")
        control = json.loads(base.read_bytes())["params"]
        if split:
            copied = ROOT/"models"/mode/"weights/candidates/interleaved-v1"/(mode+"-interleaved-copied.json")
            archived = json.loads(copied.read_bytes())
            assert archived["sha256"] == control["source"]
            assert info["keyCache"]=="exact-prefix" and manifest["context"]=="split"
            assert {**manifest,"context":"copied"} == archived["params"]
            assert np.array_equal(revised,original) and extra is prior
        else:
            assert control["source"] == source_sha
        assert control["order"] == hashlib.sha256(sequence.tobytes()).hexdigest()
        assert control["lossWeights"] == hashlib.sha256(original.tobytes()).hexdigest()
    for arm, scales, restrictions in variants:
        torch.manual_seed(731)
        name = mode+"-"+arm+"-"+suffix
        path = folder/(name+".zip")
        assert not path.exists()
        meta = dict(corpus=arm,arm="frozen",source=source_sha,context=suffix,seed=731,passes=1,
                    menu=menu["dataset"],interviewTurns=turns,totalTurns=manifest["totalTurns"],
                    lr=manifest["lr"],tableShas=tables,interruptDigest=manifest["interruptDigest"],
                    supervision=details if arm==arm_name else None,device="cpu",torch=torch.__version__,
                    order=hashlib.sha256(sequence.tobytes()).hexdigest(),
                    ledger=digest(ROOT/"tests/lineage/simulation/abstention.json"),
                    lossWeights=hashlib.sha256(scales.tobytes()).hexdigest())
        model = load_policy(menu,batches,info,state,MemoryWireVSS if split else None)
        assert info["roles"] == batches.roles
        assert all(torch.equal(model.state_dict()[k],v) for k,v in state.items())
        for part in (model.words,model.lexical):
            part.requires_grad_(False)
        trainable = [p for p in model.parameters() if p.requires_grad]
        opt = torch.optim.AdamW(trainable,lr=meta["lr"])
        model.train()
        coefficients = torch.from_numpy(scales)
        start = time.monotonic()
        total = 0.
        num = 0
        for i, idx in enumerate(schedule):
            opt.zero_grad(set_to_none=True)
            width = 1 if 510 <= idx[0] < turns+380 else len(idx)
            mass = int(batches.actions[idx].sum())
            for offset in range(0,len(idx),width):
                sub = idx[offset:offset+width]
                positions = np.concatenate([np.arange(batches.before[j],batches.before[j]+batches.actions[j]) for j in sub])
                batch = batches.batch(sub)
                if split:
                    model.world_lengths = torch.as_tensor(memory[sub])[batch[3]]
                    model.shared_prefix = int(memory[sub].min())
                    assert (model.world_lengths<batch[4][:,1]).all()
                value = loss(model,batch,coefficients[positions],
                             operation_mask=op_mask[positions],alternatives=alternatives,
                             prior_axes=unused_axes.select(restrictions,positions))
                assert torch.isfinite(value)
                (value*(len(positions)/mass)).backward()
                total += value.item()*len(positions)
                num += len(positions)
            torch.nn.utils.clip_grad_norm_(trainable,1.,error_if_nonfinite=True)
            opt.step()
            if i % 25 == 0:
                print(name,i,len(schedule),num,round(time.monotonic()-start,2),flush=True)
        assert num == len(arrays["gold"]) == 29871
        record = dict(passNumber=1,decisions=num,updates=len(schedule),loss=total/num,seconds=time.monotonic()-start)
        pack_weights(path,model.state_dict(),dict(mode=mode,variant="twice",roles=batches.roles,
                     dataset=menu["dataset"],context=suffix,simulation=meta,
                     **({"keyCache":"exact-prefix"} if split else {})))
        with path.with_suffix(".json").open("x") as f:
            json.dump(dict(mode=mode,params=meta,log=[record],sha256=digest(path)),f,indent=2)
            f.write("\n")
        print(name,record,flush=True)
