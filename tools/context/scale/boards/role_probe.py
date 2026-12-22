"""Contrastive training-only probe of numeric VSA slot pairs. No policy output or runtime hooks."""
import gzip
import json
import random
import sys
from collections import Counter
from functools import lru_cache
from hashlib import sha256
from pathlib import Path

import torch
from codec import _seed, atom_bytes

ROOT = Path(__file__).resolve().parents[4]
SOURCE = ROOT/"tests/lineage/context/boards/sources.json"
DEST = ROOT/"runs/role-probe-v1"
VALUE = _seed("rvalue")
DIM = 1024
sha = lambda x: sha256(x).hexdigest()


@lru_cache(maxsize=None)
def bits(seed):
    return int.from_bytes(atom_bytes([seed],DIM).tobytes(),"little")


def unpack(encoded):
    kind,features,_ = json.loads(encoded)
    attrs = []
    for i in range(4,len(features),2):
        if features[i][0]==VALUE:
            role,value,_ = features[i-1]
            assert value==features[i][1]
            attrs.append((role,value))
    return kind,attrs


def similarities(query, candidate):
    # Bipolar dot product computed on packed bits, exactly as in the VSA bundle.
    for r,u in query:
        a = bits(u)
        for s,v in candidate:
            yield r,s,1.-2.*(a^bits(v)).bit_count()/DIM


def pairs(peers=False, destination=DEST):
    source = json.loads(SOURCE.read_bytes())
    assert source["manifest"]["split"]=="train" and source["manifest"]["seed"]==731
    part = ROOT/"runs/boards-v1/part-00"
    events = (part/"events.jsonl").read_bytes()
    assert sha(events)==source["events"]["part-00"]["sha256"]
    rng = random.Random(731)
    counts = Counter()
    audit = sha256()
    extended = sha256()
    with gzip.open(part/"wireVSS.jsonl.gz") as f:
        raw = f.readline()
        assert sha(raw)==source["manifest"]["headers"]["wireVSS"]
        header = json.loads(raw)
        config = header["config"]
        assert config["dim"]==DIM and len(config["ops"])==67
        catalog = list(map(unpack,header["constants"]))
        for event in map(json.loads,events.splitlines()):
            if not event["accepted"]:
                continue
            line = f.readline()
            assert sha(line[:-1])==event["wireVSS"]["codecSha256"]
            t = json.loads(line)
            assert t["index"]==event["index"]
            symbols = list(map(unpack,t["symbols"]))
            memory = catalog+[symbols[i] for i in t["ids"]]
            start = len(catalog)+t["worldCount"]
            end = len(catalog)+t["gold"][0][1]
            query = [pair for _,attrs in memory[start:end] for pair in attrs]
            if peers:
                # References use absolute addresses in the concatenated catalog and prefix.
                linked = [(-role,v) for i in t["ids"][t["worldCount"]:end-len(catalog)]
                          for j,role in json.loads(t["symbols"][i])[2] if start<=j<end
                          for _,v in memory[j][1]]
            counts["turns"]+=1
            for _,pos,action,*args in t["gold"]:
                prefix = len(catalog)+pos
                assert prefix>=end
                for slot,label in enumerate(args):
                    if label<0:
                        continue
                    domain = config["domain"][action][slot]
                    assert label<prefix and domain[memory[label][0]]
                    allowed = [i for i in range(prefix) if domain[memory[i][0]] and i!=label]
                    if not allowed:
                        counts["singleton"]+=1
                        continue
                    competitor = rng.choice(allowed)
                    audit.update(json.dumps([t["index"],pos,action,slot,label,competitor]).encode())
                    rivals = [competitor]
                    if peers:
                        rivals.extend(sorted({x for x in args if x!=competitor and x in allowed}))
                        counts["additional"]+=len(rivals)-1
                    counts["pairs"]+=1
                    for rival in rivals:
                        extended.update(json.dumps([t["index"],pos,action,slot,label,rival]).encode())
                        features = Counter()
                        for index,sign in ((label,1),(rival,-1)):
                            for r,s,x in similarities(query,memory[index][1]):
                                features[r,s]+=sign*x
                        counts["noDifference"]+=not any(features.values())
                        if peers:
                            for index,sign in ((label,1),(rival,-1)):
                                for r,s,x in similarities(linked,memory[index][1]):
                                    features[r,s]+=sign*x
                        yield action,slot,features
            if counts["turns"]%1000==0:
                print(dict(counts),flush=True)
        assert not f.read()
    result = dict(split="train",source=sha(SOURCE.read_bytes()),shard="part-00",events=sha(events),
                  menu=sha(raw),dataset=config["dataset"],seed=731,dim=DIM,counts=dict(counts),
                  pairDigest=audit.hexdigest(),torch=torch.__version__)
    if peers:
        old = ROOT/"tests/lineage/context/boards/role-probe-v1/training.json"
        reference = json.loads(old.read_bytes())
        for k in ("shard","source","events","menu","pairDigest","dim","dataset","seed","split"):
            assert result[k]==reference[k]
        assert counts["pairs"]==reference["counts"]["pairs"] and counts["additional"]>0
        result.update(extendedDigest=extended.hexdigest(),original=sha(old.read_bytes()))
    with (destination/"training.json").open("x") as f:
        json.dump(result,f,indent=2)
        f.write("\n")


def fit(examples,mode,destination=DEST):
    vocab,indices,values = {},[],[]
    for i,(action,slot,features) in enumerate(examples):
        items = features.items() if mode!="pooled" else [((0,0),sum(features.values()))]
        for (r,s),x in items:
            if x and (mode!="peers" or r>0):
                for key in [(-1,-1,r,s),(action,slot,r,s)]:
                    indices.append((i,vocab.setdefault(key,len(vocab))))
                    values.append(x)
    x = torch.sparse_coo_tensor(torch.tensor(indices).T,torch.tensor(values,dtype=torch.double),
                                (len(examples),len(vocab))).coalesce()
    del indices,values
    w = torch.zeros(len(vocab),dtype=torch.double,requires_grad=True)
    opt = torch.optim.LBFGS([w],line_search_fn="strong_wolfe",max_iter=500,
                            tolerance_grad=1e-8,tolerance_change=1e-11,history_size=10)
    losses = []

    def loss():
        opt.zero_grad()
        gap = torch.sparse.mm(x,w[:,None])
        objective = torch.nn.functional.softplus(-gap).sum()+.5*w.square().sum()
        assert torch.isfinite(objective)
        objective.backward()
        losses.append(float(objective.detach()))
        return objective

    opt.step(loss)
    loss()
    assert losses[-1]<losses[0]
    result = dict(mode=mode,train=sha((destination/"training.json").read_bytes()),loss=losses,
                  iterations=opt.state[w]["n_iter"],gradient=w.grad.abs().max().item(),
                  rows=[[*k,float(w[j].detach())] for k,j in vocab.items()])
    with (destination/(mode+".json")).open("x") as f:
        json.dump(result,f,separators=(",",":"))
        f.write("\n")
    print(mode,len(vocab),losses[0],losses[-1],flush=True)


if __name__=="__main__":
    assert len(sys.argv)==1
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    DEST.mkdir(exist_ok=False)
    training = list(pairs())
    print("pairs",len(training),flush=True)
    for kind in ("pooled","roles"):
        fit(training,kind)
