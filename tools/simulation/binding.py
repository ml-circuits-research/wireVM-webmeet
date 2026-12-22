"""Fit role-specific query channels jointly with each frozen 71-operation VSS policy."""
import argparse
from array import array
from collections import Counter
from functools import lru_cache
from hashlib import sha256
import json
import random
import sys

import numpy as np
import torch
from fit import ROOT, Batches, digest, load_policy, pack_weights, unpack
from mixed import load
sys.path.insert(0,str(ROOT/"tools/context/scale/boards"))
from role_probe import VALUE, DIM, similarities


class Channels:
    def __init__(self, arrays):
        self.arrays = arrays
        self.start = np.cumsum(arrays["sizes"])-arrays["sizes"]

    @lru_cache(maxsize=65536)
    def values(self, row):
        n = self.arrays["sizes"][row]
        offset = self.start[row]
        f = self.arrays["atoms"][offset:offset+n]
        return [(int(f[j-1,0]),int(f[j,1])) for j in range(4,n,2) if f[j,0]==VALUE]

    def query(self, ids, start, end):
        x = self.arrays
        keep = [pair for j in ids[start:end] for pair in self.values(j)]
        for k in ids[start:end]:
            for target,role in x["edges"][x["offset"][k]:x["offset"][k+1]]:
                if start<=target<end:
                    keep.extend((-int(role),v) for _,v in self.values(ids[target]))
        return keep


class Objective:
    def __init__(self):
        self.keys = {}
        self.rows = array("q")
        self.cols = array("q")
        self.feature = array("d")
        self.gaps = array("d")
        self.examples = []
        self.schedule = sha256()
        self.counts = Counter()

    def add(self, query, positive, negative, gap, turn, step, op, slot, good, bad):
        index = len(self.gaps)
        self.gaps.append(gap)
        self.schedule.update(json.dumps([turn,step,op,slot,good,bad]).encode())
        x = Counter()
        for sign,item in ((1,positive),(-1,negative)):
            for r,s,value in similarities(query,item):
                x[r,s]+=sign*value
        self.add_terms(index,op,slot,x)
        # Store only numeric training features for reproducible cross-language checks.
        if (op,slot) not in self.counts and any(x.values()):
            self.examples.append(dict(index=index,op=op,slot=slot,query=query,a=positive,b=negative))
            self.counts[op,slot]=1

    def add_terms(self,index,op,slot,x):
        self.counts["sameFeatures"]+=not any(x.values())
        for (r,s),value in x.items():
            if value:
                for key in [(-1,-1,r,s),(op,slot,r,s)]:
                    self.rows.append(index)
                    self.cols.append(self.keys.setdefault(key,len(self.keys)))
                    self.feature.append(value)

    def fit(self):
        columns = len(self.keys)
        coords = torch.stack([torch.frombuffer(z,dtype=torch.long) for z in (self.rows,self.cols)])
        x = torch.sparse_coo_tensor(coords,torch.frombuffer(self.feature,dtype=torch.double),
                                    (len(self.gaps),columns),check_invariants=True).coalesce()
        base = torch.frombuffer(self.gaps,dtype=torch.double)
        weights = torch.zeros(columns,dtype=torch.double,requires_grad=True)
        opt = torch.optim.LBFGS([weights],line_search_fn="strong_wolfe",max_iter=500,
                                tolerance_grad=1e-8,tolerance_change=1e-11,history_size=10)
        history = []

        def logits():
            return torch.sparse.mm(x,weights[:,None]).flatten()

        def closure():
            opt.zero_grad()
            loss = torch.nn.functional.softplus(-base-logits()).sum()+.5*weights.square().sum()
            assert torch.isfinite(loss)
            loss.backward()
            history.append(float(loss.detach()))
            if len(history)%25==0:
                print("optimizer",len(history),history[-1],flush=True)
            return loss

        assert not torch.count_nonzero(logits())
        opt.step(closure)
        closure()
        assert history[-1]<history[0] and torch.isfinite(weights).all()
        vector = weights.detach().float()
        actual = torch.sparse.mm(x,vector.double()[:,None]).flatten()
        for sample in self.examples:
            sample["gap"] = float(actual[sample["index"]])
        return vector,dict(iterations=opt.state[weights]["n_iter"],losses=history,
                           gradient=weights.grad.abs().max().item(),coefficients=columns,
                           pairs=len(self.gaps),pairsSHA=self.schedule.hexdigest(),
                           before=int((base>0).sum()),after=int((base+actual>0).sum()),
                           counts={k:v for k,v in self.counts.items() if isinstance(k,str)})


@torch.no_grad()
def collect(model, menu, batches, memory, channels):
    objective = Objective()
    rng = random.Random(731)
    constants = menu["constants"]
    domain = model.domain if model is not None else torch.tensor(menu['domain'],dtype=torch.bool)
    for turn,world in enumerate(memory):
        encoding, inp, types, rows, labels = batches.batch(np.array([turn]))
        assert len(labels) and torch.all(labels[:,0]==turn)
        if model is None:
            available = torch.arange(types.shape[1])[None,:]<(constants+labels[:,1,None])
        else:
            _,scores,_,_,available = model(model.embed(*encoding),inp,types,rows,labels[:,1],labels[:,2],
                                           training_features=True)
        begin = batches.starts[turn]
        ids = [*range(1,constants+1),*batches.wire[begin:begin+batches.lens[turn]].tolist()]
        query = channels.query(ids,constants+int(world),constants+int(labels[0,1]))
        for i,(_,step,op,*args) in enumerate(labels.tolist()):
            for slot,good in enumerate(args):
                if good<0:
                    continue
                mask = domain[op,slot][types[0]] & available[i]
                assert mask[good] and good<constants+step
                mask[good]=False
                allowed, = torch.where(mask)
                if not len(allowed):
                    objective.counts["singleton"]+=1
                    continue
                sample = int(allowed[rng.randrange(len(allowed))])
                peers = sorted({j for j in args if j>=0 and j!=sample and mask[j]})
                objective.counts["random"]+=1
                objective.counts["peers"]+=len(peers)
                for bad in [sample,*peers]:
                    gap = 0. if model is None else float(scores[i,slot,good])-float(scores[i,slot,bad])
                    objective.add(query,channels.values(ids[good]),channels.values(ids[bad]),
                                  gap,turn,step,op,slot,good,bad)
        if turn%100==0:
            print(turn,len(memory),len(objective.gaps),len(objective.keys),flush=True)
    return objective


def train(mode):
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.manual_seed(731)
    ctx = "copied" if mode=="wireVSS" else "sum"
    source = ROOT/"models"/mode/"weights/candidates/interleaved-v1"/(mode+"-interleaved-"+ctx+".zip")
    prior = json.loads(source.with_suffix(".json").read_bytes())
    assert digest(source)==prior["sha256"]
    info,state = unpack(source)
    old = info["simulation"]
    folder = ROOT/"runs/binding-v1"
    folder.mkdir(exist_ok=True)
    dest = folder/(mode+"-binding16-"+ctx+".zip")
    assert not dest.exists() and not dest.with_suffix(".json").exists()
    menu,arrays,memory,_,_,turns,hashes = load(mode,"interleaved",retain_atoms=True)
    assert turns==1372 and len(memory)==old["totalTurns"]==9822
    assert hashes==old["tableShas"] and arrays["interruptDigest"]==old["interruptDigest"]
    assert len(arrays["gold"])==prior["log"][-1]["decisions"]==29871
    assert menu["dataset"]==info["dataset"] and len(menu["ops"])==72 and menu["dim"]==DIM
    batches = Batches(menu,arrays,"cpu",1)
    model = load_policy(dict(menu,context=ctx),batches,info,state).eval()
    assert batches.roles==info["roles"] and all(torch.equal(v,state[k]) for k,v in model.state_dict().items())
    objective = collect(model,menu,batches,memory,Channels(arrays))
    del model,batches
    targets = sha256(arrays["gold"].tobytes()).hexdigest()
    del arrays
    vector,log = objective.fit()
    params = dict(arm="frozen",corpus="binding16",context=ctx,menu=menu["dataset"],source=prior["sha256"],
                  trainingRecords=old["trainingRecords"],tableShas=hashes,interruptDigest=old["interruptDigest"],
                  seed=731,targetsSHA=targets,totalTurns=len(memory),decisions=29871,torch=torch.__version__)
    # Keep the projection as a one-dimensional tensor. Its sparse coordinates are numeric.
    pack_weights(dest,{**state,"binding.weight":vector},
                 dict(mode=mode,variant="twice",roles=info["roles"],context=ctx,dataset=menu["dataset"],
                      simulation=params,binding=list(objective.keys)))
    _,saved = unpack(dest)
    assert all(torch.equal(saved[k],v) for k,v in state.items())
    assert torch.equal(saved["binding.weight"],vector)
    with dest.with_suffix(".checks.json").open("x") as f:
        json.dump(objective.examples,f)
        f.write("\n")
    with dest.with_suffix(".json").open("x") as f:
        json.dump(dict(mode=mode,params=params,log=log,sha256=digest(dest)),f,indent=2)
        f.write("\n")


if __name__=="__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode",choices=["toolVSS","wireVSS"])
    train(parser.parse_args().mode)
