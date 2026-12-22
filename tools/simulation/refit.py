"""Refit the shared argument projection on approved primary score pointers only."""
from pathlib import Path
from hashlib import sha256
import argparse
import gzip
import json
import subprocess

import numpy as np
import torch
from torch.nn.functional import cross_entropy
from fit import ROOT, Batches, digest, load_policy, pack, pack_weights, read, unpack


def training(mode, params, endpoint, *, with_operations=False):
    # Collect the same typed primary pointers as the independent count control.
    # No development data, word reader or predictions enter this process.
    home = ROOT.parent / "sop-llm-dataset/datasets/common/simulation/batches"
    expected = []
    complete = []
    groups = [f"{n:03}" for n in (8,16,36,56,76,100) if n<=endpoint]
    hashes = {}
    for suffix in ["consensus-v1", *("tables-v1-"+n for n in groups)]:
        path = home / suffix / "records.jsonl.gz"
        if suffix == "consensus-v1":
            assert digest(path) == params["trainingRecords"]
        else:
            key = suffix[-3:]
            hashes[key] = digest(path)
            if key in params["tableShas"]:
                assert hashes[key] == params["tableShas"][key]
        for line in gzip.open(path):
            session = json.loads(line)
            assert session["accepted"] and session["split"] == "train"
            for t in session["turns"]:
                complete.append(t["complete"])
                expected.append(("axis."+t["open"]["axis"], t["steps"]))
    assert params["interviewTurns"] == 1372
    assert len(expected) == {16:1372,36:2448,100:5871}[endpoint]
    corpus = "interleaved" if endpoint==16 else "refit"+str(endpoint)
    values = []
    cmd = ["node", Path(__file__).with_name("encode.mjs"), mode, "frozen", corpus, "values"]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as worker:
        header = read(worker)
        assert header["interruptDigest"] == params["interruptDigest"] and header["interruptionCount"] == 380
        assert header["tableShas"] == hashes
        groups = header["index"]
        arrays = pack(worker, header, [{"visitor": i} for i in range(len(groups))], current_values=values)
        worker.stdin.close()
        assert not worker.wait()
    menu = header["config"]
    assert len(expected) == len(values) and menu["dataset"] == params["menu"]
    choices, positions, operations = [], [], []
    offset = 0
    for i, (calls, (axis, steps)) in enumerate(zip((r for g in groups for r in g), expected, strict=True)):
        assert calls == [s["call"] for s in steps]
        if with_operations:
            assert calls[0]["type"]=="tool.profile-close"
            first = calls[1]["type"]
            assert first in ("tool.profile-ask","tool.profile-observe","tool.profile-infer")
            if complete[i] or first!="tool.profile-ask":
                operations.append(offset+1)
        for j, call in enumerate(calls):
            gold = arrays["gold"][offset+j]
            assert gold[0] == i and menu["ops"][gold[2]] == call["type"]
            args = call["args"]
            if args.get("axis") != axis or "score" not in args:
                continue
            slot = menu["slots"][gold[2]].index("score")
            assert gold[3+slot] == steps[j]["target"][2+slot]
            choices.append(offset+j)
            positions.append(slot)
        offset += len(calls)+1
    assert len(choices) == {16:892,36:1390,100:3029}[endpoint] and offset == len(arrays["gold"])
    # Batches rebuilds the incoming graph at the labelled decision index.
    # Keep all preceding wires, omitting redundant forward passes at other indices.
    original = arrays["gold"]
    arrays["gold"] = original[choices]
    turns = arrays["gold"][:,0]
    assert np.all(np.diff(turns)>0)
    inputs = [values[i] for i in turns]
    assert all(inputs) and all(0 < x < menu["bins"] for row in inputs for x in row)
    if endpoint>16:
        old = ROOT/"models"/mode/"weights/candidates/refit-v1"
        prior = json.loads(next(old.glob(mode+"-refit16-*.json")).read_bytes())["params"]
        assert np.sum(turns<1372) == 892
        assert sha256(json.dumps(inputs[:892]).encode()).hexdigest() == prior["inputSHA"]
        assert sha256(arrays["gold"][:892].tobytes()).hexdigest() == prior["targetsSHA"]
    if with_operations:
        assert endpoint==100 and len(operations)==5287
        path = ROOT/"models"/mode/"weights/candidates/refit-100"
        reference = json.loads(next(path.glob(mode+"-refit100-*.json")).read_bytes())["params"]
        assert sha256(json.dumps(inputs).encode()).hexdigest() == reference["inputSHA"]
        assert sha256(arrays["gold"].tobytes()).hexdigest() == reference["targetsSHA"]
        assert hashes==reference["tableShas"]
        kept = sorted(set(choices).union(operations))
        assert len(kept)==5506
        arrays["gold"] = original[kept]
        op_index = np.searchsorted(kept,operations)
        score_index = np.searchsorted(kept,choices)
        assert np.array_equal(arrays["gold"][score_index],original[choices])
        return menu, arrays, values, op_index, score_index, positions, hashes
    return menu, arrays, turns, inputs, positions, hashes


@torch.no_grad()
def forward(model, batches, turn, slot, ids, check=False):
    encoding, inp, types, rows, labels = batches.batch(np.array([turn]))
    assert len(labels) == 1 and int(labels[0,0]) == turn
    current = torch.tensor([ids], dtype=torch.long)
    args = model.embed(*encoding), inp, types, rows, labels[:,1], labels[:,2]
    op, scores, _, keys, available = model(*args, current_values=current, training_features=True)
    if check:
        plain, base = model(*args, current_values=torch.zeros_like(current))
        assert torch.equal(plain, op) and torch.equal(base, scores)
    domain = model.domain[labels[0,2],slot][types[0]] & available[0]
    which, = torch.where(domain)
    assert len(which) == 5
    target, = torch.where(which == labels[0,slot+3])
    assert len(target) == 1
    keys = keys[0,which]
    return scores[0,slot,which].double(), keys.double()/keys.shape[-1]**.5, int(target.item())


def optimize(values, scores, keys, labels):
    # For fixed states and keys the full model logits are affine in current.weight.
    # Compact the zero-initialized table to features actually present in training.
    vocab = sorted(set(x for v in values for x in v))
    cols = {token:j for j,token in enumerate(vocab)}
    ix = torch.tensor([(i,cols[k]) for i,v in enumerate(values) for k in v]).T
    counts = torch.sparse_coo_tensor(ix, torch.ones(ix.shape[1],dtype=torch.double),
                                    (len(values), len(vocab))).coalesce()
    width = keys.shape[-1]
    squared = (keys-keys.mean(1,keepdim=True)).square().sum(2).mean()
    assert squared.isfinite() and squared > 0
    weights = torch.zeros((len(vocab),width),dtype=torch.double,requires_grad=True)
    optimizer = torch.optim.LBFGS([weights], line_search_fn="strong_wolfe", max_iter=500,
                                  tolerance_grad=1e-8, tolerance_change=1e-11, history_size=10)

    def logits():
        pooled = torch.sparse.mm(counts, weights)
        return scores+torch.bmm(keys,pooled.unsqueeze(-1)).squeeze(-1)

    counts_log = []
    def closure():
        optimizer.zero_grad()
        ce = cross_entropy(logits(),labels,reduction="sum")
        objective = ce + .5*squared*weights.square().sum()
        assert torch.isfinite(objective)
        objective.backward()
        counts_log.append([float(ce.detach()),float(objective.detach())])
        if len(counts_log)%25 == 0:
            print("optimizer",len(counts_log),counts_log[-1],flush=True)
        return objective

    optimizer.step(closure)
    closure()
    fitted = logits().detach()
    assert counts_log[-1][1] < counts_log[0][1]
    stats = dict(optimizer="LBFGS",iterations=optimizer.state[weights]["n_iter"],
                 squaredScale=float(squared),rows=len(vocab),evaluations=counts_log,
                 trainExactBefore=int((scores.argmax(1)==labels).sum()),
                 trainExactAfter=int((fitted.argmax(1)==labels).sum()))
    return vocab, weights.detach().float(), fitted, stats


def frozen_roles(batches, roles):
    """Match models/common/propagation.mjs when a later reading has a new edge role."""
    lookup = {r:i+1 for i,r in enumerate(roles)}
    assert len(lookup)==len(roles)
    old = batches.roles
    mapping = np.array([0]+[lookup.get(r,0) for r in old],dtype=np.int32)
    unknown = [r for r in old if r not in lookup]
    for i,r in enumerate(old,1):
        assert (int(mapping[i])==0) if r in unknown else (roles[mapping[i]-1]==r)
    source = batches.edges[:,1]
    assert np.all((source>0)&(source<=len(old)))
    batches.edges[:,1] = mapping[source]
    batches.roles = list(roles)
    return dict(codes=unknown,edges=int(np.count_nonzero(batches.edges[:,1]==0)))


def fit(mode, endpoint=16):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    suffix = "sum" if mode == "toolVSS" else "copied"
    source = ROOT/"models"/mode/"weights/candidates/interleaved-v1"/(mode+"-interleaved-"+suffix+".zip")
    family = "refit-v1" if endpoint==16 else "refit-"+str(endpoint)
    arm = "refit"+str(endpoint)
    out = ROOT/"runs"/family/(mode+"-"+arm+"-"+suffix+".zip")
    out.parent.mkdir(exist_ok=True)
    assert not out.exists() and not out.with_suffix(".json").exists()
    info, state = unpack(source)
    params = info["simulation"]
    assert digest(source) == json.loads(source.with_suffix(".json").read_bytes())["sha256"]
    menu, arrays, turns, values, positions, hashes = training(mode,params,endpoint)
    batches = Batches(menu,arrays,"cpu",1)
    missing = frozen_roles(batches,info["roles"])
    assert endpoint==100 or not missing["codes"]
    print("Unknown edge roles mapped to the archived fallback",missing,flush=True)
    model = load_policy(dict(menu,context=suffix),batches,info,state).eval()
    assert all(torch.equal(model.state_dict()[k],v) for k,v in state.items())
    assert batches.roles == info["roles"]
    model.requires_grad_(False)
    model.enable_input_projection(menu["bins"],"pointer")
    assert not torch.count_nonzero(model.current.weight)
    examples = list(zip(turns,positions,values,strict=True))
    outputs = []
    for i, row in enumerate(examples):
        outputs.append(forward(model,batches,*row,check=i==0))
        if i%50 == 0:
            print(mode,i,len(turns),"prefixes",flush=True)
    scores, keys, targets = zip(*outputs)
    vocab, new, fitted, stats = optimize(values,torch.stack(scores),torch.stack(keys),torch.tensor(targets))
    with torch.no_grad():
        model.current.weight[vocab] = new
    assert not torch.count_nonzero(model.current.weight[0])
    for i in range(len(examples)):
        actual, _, target = forward(model,batches,*examples[i])
        assert target == targets[i]
        torch.testing.assert_close(actual,fitted[i],rtol=1e-4,atol=1e-4)
        if i%50 == 0:
            print(mode,i,len(turns),"full model parity",flush=True)
    meta = dict(corpus=arm,context=suffix,arm="frozen",source=digest(source),seed=731,
                menu=menu["dataset"],trainingRecords=params["trainingRecords"],tableShas=hashes,
                interruptDigest=params["interruptDigest"],inputProjection="pointer",frozen=True,
                approved=len(turns),inputSHA=sha256(json.dumps(values).encode()).hexdigest(),
                targetsSHA=sha256(arrays["gold"].tobytes()).hexdigest(),torch=torch.__version__)
    if missing["codes"]:
        meta["unseenTrainingRoles"] = missing
    pack_weights(out,model.state_dict(),dict(mode=mode,variant="twice",roles=batches.roles,context=suffix,
                 dataset=menu["dataset"],simulation=meta,inputProjection="pointer"))
    _, restored = unpack(out)
    assert set(restored) == set(state)|{"current.weight"}
    assert all(torch.equal(restored[k],v) for k,v in state.items())
    assert torch.count_nonzero(restored["current.weight"]) and not torch.count_nonzero(restored["current.weight"][0])
    with out.with_suffix(".json").open("x") as f:
        json.dump(dict(mode=mode,params=meta,log=stats,sha256=digest(out)),f,indent=2)
        f.write("\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode",choices=["toolVSS","wireVSS"])
    parser.add_argument("--through",type=int,choices=[16,36,100],default=16)
    args = parser.parse_args()
    fit(args.mode, args.through)
