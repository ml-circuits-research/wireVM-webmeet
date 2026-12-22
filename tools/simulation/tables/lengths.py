"""Audit the distribution of actual training labels by reply length. Post-hoc, no policy calls."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import argparse
import gzip
import json

root = Path(__file__).resolve().parents[3]
base = root.parent / "sop-llm-dataset/datasets/common/simulation/batches"
steps = [0, 8, 16, 36, 56, 76, 100]
parser = argparse.ArgumentParser()
parser.add_argument("last", type=int, choices=steps)
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
sources = {}
report = {}
groups = {k: Counter() for k in ("short","medium","long")}
for endpoint in steps:
    name = f"tables-v1-{endpoint:03}" if endpoint else "consensus-v1"
    m = json.loads((base/name/"manifest.json").read_bytes())
    raw = gzip.decompress((base/name/"records.jsonl.gz").read_bytes())
    sources[name] = sha256(raw).hexdigest()
    assert sources[name]==m["sha256"]
    for s in map(json.loads, raw.splitlines()):
        assert s["accepted"] and s["split"]=="train"
        for t in s["turns"]:
            n = len(t["say"].split())
            r = groups["short" if n<=12 else "medium" if n<=65 else "long"]
            calls = [op["call"] for op in t["steps"]]
            assert calls[0]["type"]=="tool.profile-close" and calls[-1]["type"]=="tool.profile-ask"
            r["turns"]+=1
            r["complete"]+=int(t["complete"])
            r["noObservation"]+=int(len(calls)==2)
            r["directAskSupervised"]+=int(len(calls)==2 and t["complete"])
            used = set()
            for op in calls[1:-1]:
                assert op["type"] in ("tool.profile-observe","tool.profile-infer")
                a = op["args"]
                assert a["axis"] not in used
                used.add(a["axis"])
                role = "requested" if a["axis"]=="axis."+t["open"]["axis"] else "extra"
                value = int(a["score"].split(".")[1])
                r[role]+=1
                r[role+("High" if value>3 else "Low" if value<3 else "Neutral")]+=1
                r[role+"Inferred"]+=int(op["type"]=="tool.profile-infer")
    report[endpoint] = {k: dict(v) for k,v in groups.items()}
    if endpoint==args.last:
        break
if args.last>=16:
    assert sum(x["turns"] for x in report[16].values())==1372
    assert sum(x["requested"] for x in report[16].values())==892
path = root/"tests/lineage/simulation"/f"training-lengths-{args.last}.json"
out = json.dumps(dict(split="train",measure="accepted answer turns at each cumulative endpoint",
                      hashes=sources,counts=report),indent=2)+"\n"
if args.write:
    with path.open("x") as f:
        f.write(out)
else:
    assert path.read_text()==out
for n,by_class in report.items():
    print(n,[(name,r.get("turns",0),r.get("requested",0),r.get("directAskSupervised",0),r.get("extra",0))
             for name,r in by_class.items()])
