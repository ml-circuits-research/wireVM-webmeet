"""Fit one existing values embedding for both action and primary score supervision."""
import argparse
import json
from collections import Counter
from hashlib import sha256

import numpy as np
import torch
from torch.nn.functional import cross_entropy
from fit import ROOT, Batches, digest, load_policy, pack_weights, unpack
from refit import frozen_roles, training


@torch.no_grad()
def replay(model, batches, turns, values, selected, progress):
    states, keys, roles, targets, observed_ops, observed_scores = [], [], [], [], [], []
    for n,turn in enumerate(turns):
        encoding, inp, types, rows, labels = batches.batch(np.array([turn]))
        assert torch.all(labels[:,0]==turn)
        ids = torch.tensor([values[turn]],dtype=torch.long)
        args = model.embed(*encoding),inp,types,rows,labels[:,1],labels[:,2]
        op,scores,state,all_keys,available = model(*args,current_values=ids,training_features=True)
        if n==0 and progress=="initial":
            blank = model(*args,current_values=torch.zeros_like(ids))
            assert torch.equal(op,blank[0]) and torch.equal(scores,blank[1])
        states.append(state)
        observed_ops.append(op)
        for i,label in enumerate(labels):
            slot = selected.get(batches.before[turn]+i)
            if slot is None:
                continue
            domain = model.domain[label[2],slot][types[0]] & available[i]
            which, = torch.where(domain)
            target, = torch.where(which==label[3+slot])
            assert len(which)==5 and len(target)==1
            targets.append(int(target.item()))
            roles.append(model.role(model.arity*label[2]+slot))
            keys.append(all_keys[i,which])
            observed_scores.append(scores[i,slot,which])
        if n%100==0:
            print(progress,n,len(turns),flush=True)
    assert len(keys)==len(targets)==len(selected)
    return (torch.cat(states),torch.stack(keys),torch.stack(roles),torch.tensor(targets),
            torch.cat(observed_ops),torch.stack(observed_scores))


def fit(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    suffix = "sum" if mode=="toolVSS" else "copied"
    source = ROOT/"models"/mode/"weights/candidates/interleaved-v1"/(mode+"-interleaved-"+suffix+".zip")
    output = ROOT/"runs/state-100"/(mode+"-state100-"+suffix+".zip")
    output.parent.mkdir(exist_ok=True)
    assert not output.exists() and not output.with_suffix(".json").exists()
    assert digest(source)==json.loads(source.with_suffix(".json").read_bytes())["sha256"]
    info, frozen = unpack(source)
    params = info["simulation"]
    menu, arrays, values, op, score, slots, hashes = training(mode,params,100,with_operations=True)
    batches = Batches(menu,arrays,"cpu",1)
    missing = frozen_roles(batches,info["roles"])
    model = load_policy(dict(menu,context=suffix),batches,info,frozen).eval()
    assert all(torch.equal(t,frozen[k]) for k,t in model.state_dict().items())
    model.requires_grad_(False)
    model.enable_input_projection(menu["bins"],"values")
    model.requires_grad_(False)
    gold = arrays["gold"]
    turns, where = np.unique(gold[:,0],return_inverse=True)
    assert len(turns)==len(op) and np.array_equal(turns,gold[op,0])
    ids = [values[i] for i in turns]
    assert all(0<x<menu["bins"] for v in ids for x in v)
    selected = dict(zip(score,slots,strict=True))
    states,keys,roles,targets,raw_ops,raw_scores = replay(model,batches,turns,values,selected,"initial")
    actions = torch.tensor(gold[op,2],dtype=torch.long)
    distribution = Counter(menu["ops"][k] for k in actions.tolist())
    print(mode,missing,distribution,flush=True)
    vocab = sorted({k for v in ids for k in v})
    index = {k:i for i,k in enumerate(vocab)}
    coords = torch.tensor([(i,index[k]) for i,v in enumerate(ids) for k in v]).T
    counts = torch.sparse_coo_tensor(coords,torch.ones(coords.shape[1],dtype=torch.float64),
                                     (len(ids),len(vocab))).coalesce()
    weight = torch.zeros(len(vocab),states.shape[1],dtype=torch.float64,requires_grad=True)
    # All states, roles, keys and both readouts are constant during optimization.
    from copy import deepcopy
    heads = [deepcopy(head).double() for head in (model.op,model.query)]
    state = states.double()
    role = roles.double()
    key = keys.double()/keys.shape[2]**.5
    w = heads[0].weight
    scale = (w-w.mean(0,keepdim=True)).square().sum(1).mean()
    assert torch.isfinite(scale) and scale>0
    optimizer = torch.optim.LBFGS([weight],line_search_fn="strong_wolfe",max_iter=500,
                                  tolerance_grad=1e-8,tolerance_change=1e-11,history_size=10)
    history = []

    def logits():
        revised = state+torch.sparse.mm(counts,weight)[where]
        ops = heads[0](revised[op])
        q = heads[1](torch.cat((revised[score],role),dim=1))
        return ops,torch.bmm(key,q.unsqueeze(-1)).squeeze(-1)

    @torch.no_grad()
    def check(actual_ops,actual_scores):
        est_ops,est_scores = logits()
        torch.testing.assert_close(actual_ops[op].double(),est_ops,rtol=1e-4,atol=1e-4)
        torch.testing.assert_close(actual_scores.double(),est_scores,rtol=1e-4,atol=1e-4)
        return dict(op=int((est_ops.argmax(1)==actions).sum()),score=int((est_scores.argmax(1)==targets).sum()))

    def closure():
        optimizer.zero_grad()
        o,p = logits()
        ops = cross_entropy(o,actions,reduction="sum")
        args = cross_entropy(p,targets,reduction="sum")
        cost = ops+args+.5*scale*weight.square().sum()
        assert torch.isfinite(cost)
        cost.backward()
        history.append([float(v.detach()) for v in [ops,args,cost]])
        if len(history)%25==0:
            print("optimizer",len(history),history[-1],flush=True)
        return cost

    before = check(raw_ops,raw_scores)
    optimizer.step(closure)
    closure()
    assert history[-1][-1]<history[0][-1]
    with torch.no_grad():
        model.current.weight[vocab] = weight.detach().float()
        assert not torch.count_nonzero(model.current.weight[0])
    *_,y,o,p = replay(model,batches,turns,values,selected,"parity")
    assert torch.equal(y,targets)
    after = check(o,p)
    log = dict(optimizer="LBFGS",iterations=optimizer.state[weight]["n_iter"],evaluations=history,
               squaredScale=float(scale),trainExactBefore=before,trainExactAfter=after)
    meta = dict(corpus="state100",context=suffix,arm="frozen",frozen=True,source=digest(source),seed=731,
                menu=menu["dataset"],trainingRecords=params["trainingRecords"],tableShas=hashes,
                interruptDigest=params["interruptDigest"],inputProjection="values",approved=len(score),
                operations=len(op),firstOperations=distribution,unseenTrainingRoles=missing,
                targetsSHA=sha256(gold.tobytes()).hexdigest(),inputSHA=sha256(json.dumps(ids).encode()).hexdigest(),
                torch=torch.__version__)
    pack_weights(output,model.state_dict(),dict(mode=mode,variant="twice",roles=batches.roles,context=suffix,
                 dataset=menu["dataset"],simulation=meta,inputProjection="values"))
    _,saved = unpack(output)
    assert set(saved)==set(frozen)|{"current.weight"}
    assert all(torch.equal(saved[k],v) for k,v in frozen.items())
    assert torch.count_nonzero(saved["current.weight"]) and not torch.count_nonzero(saved["current.weight"][0])
    with output.with_suffix(".json").open("x") as fp:
        json.dump(dict(mode=mode,params=meta,log=log,sha256=digest(output)),fp,indent=2)
        fp.write("\n")


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode",choices=["toolVSS","wireVSS"])
    fit(parser.parse_args().mode)
