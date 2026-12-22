"""Count typed syllabi by target and by admitted execution. No accuracy claims."""
from collections import Counter
from pathlib import Path
from hashlib import sha256
import gzip
import json
import sys

repo = Path(__file__).resolve().parents[3]
here = repo/"tests/lineage/simulation/conversationPlans38"
data = repo.parent/"sop-llm-dataset/datasets/common/simulation/batches/conversationPlans38"
bank = json.loads((here/"contract.json").read_bytes())["bank"]
axes = [b["id"] for b in bank]


def ledger(name):
    directory = data/name
    archive = directory/"records.jsonl.gz"
    summary = json.loads((directory/"summary.json").read_bytes())
    assert sha256(archive.read_bytes()).hexdigest() == summary["archive"]
    with (directory/"source.jsonl").open() as requests, gzip.open(archive,"rt") as stream:
        for expected, actual in zip(map(json.loads,requests),map(json.loads,stream),strict=True):
            assert actual["id"]==expected["id"]
            yield expected,actual


def observe():
    levels = {axis:[[] for _ in range(5)] for axis in axes}
    for cohort in ("observe","supplement"):
        for r,d in ledger(cohort):
            vote = levels[r["axis"]][r["score"]-1]
            vote.append(dict(id=r["id"],accepted=d["accepted"],
                shape=d["turns"][-1]["shape"] if d["accepted"] else None))
    table=[]
    for axis,row in levels.items():
        for score,attempts in enumerate(row,1):
            kept = [item["shape"] for item in attempts if item["accepted"]]
            table.append(dict(axis=axis,score=score,assigned=len(attempts),
                              admitted=len(kept),distinctShapes=len(set(kept))))
    return dict(explicit=table, admittedDistribution=dict(sorted(Counter(str(r["admitted"]) for r in table).items())))


def multi(cohorts):
    plans = {}
    active = set()
    failures = Counter()
    chosen = set()
    texts = set()
    shapes = set()
    for cohort in cohorts:
        for r,doc in ledger(cohort):
            key = r.get("retries",r["id"])
            if cohort=="multi":
                assert key not in plans
                plans[key]=dict(axis=r["axis"],assignments=r["assignments"],attempts=[])
            for k in ("axis","assignments"):
                assert r[k]==plans[key][k]
            case = dict(id=r["id"],accepted=doc["accepted"])
            if doc["accepted"]:
                assert key not in active
                active.add(key)
                answer=doc["turns"][-1]
                assert answer["after"]["profile"]["axes"]=={a["axis"]:a["score"] for a in r["assignments"]}
                assert len(answer["calls"])==len(r["assignments"])+2
                shape = answer["shape"]
                shapes.add(shape)
                texts.add(r["say"])
                case["shape"]=shape
            else:
                case["failure"]=doc.get("failure",{}).get("stage","unspecified")
                failures[case["failure"]]+=1
            plans[key]["attempts"].append(case)
    pairs,triples=Counter(),Counter()
    columns={axis:[0]*5 for axis in axes}
    lead=Counter()
    for key,details in plans.items():
        n=len(details["assignments"])
        assert n in (2,3)
        names=tuple(sorted(a["axis"] for a in details["assignments"]))
        assert names not in chosen
        chosen.add(names)
        row=pairs if n==2 else triples
        row["plans"]+=1
        if key in active:
            row["covered"]+=1
            lead[details["axis"]]+=1
            for a in details["assignments"]:
                columns[a["axis"]][a["score"]-1]+=1
    assert pairs["plans"]==1431 and triples["plans"]==540
    return dict(cohorts=cohorts,pairs=dict(pairs),triples=dict(triples),uniqueMessages=len(texts),
                uniqueStructures=len(shapes),assignments=sum(map(sum,columns.values())),
                failures=dict(failures),axes=columns,first=dict(lead),missing=sorted(set(plans)-active)),plans


def save(name,content):
    path=here/name
    if "--check" in sys.argv:
        assert content==path.read_bytes()
    else:
        with path.open("xb") as f:
            f.write(content)


def report(k,summary):
    save(k+".json",(json.dumps(summary,indent=2)+"\n").encode())
    print(k,summary.get("admittedDistribution"),summary.get("pairs"),summary.get("triples"),summary.get("assignments"))


if __name__=="__main__":
    if sys.argv[1]=="observe":
        report("explicit",observe())
    else:
        names=[k for k in sys.argv[1:] if k!="--check"]
        result,rows=multi(names)
        report("jointAxes",result)
        body="".join(json.dumps(dict(id=k,**r),separators=(",",":"))+"\n" for k,r in rows.items())
        save("jointAxes.jsonl.gz",gzip.compress(body.encode(),mtime=0))
