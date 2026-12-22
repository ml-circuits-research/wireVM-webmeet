"""Count actual support per typed row from frozen projects. No model calls."""
from collections import Counter, defaultdict
from pathlib import Path
from hashlib import sha256
import gzip
import json
import sys

repo = Path(__file__).resolve().parents[3]
base = repo.parent/"sop-llm-dataset/datasets/common/simulation/batches/conversationPlans38"
audit = repo/"tests/lineage/simulation/conversationPlans38"
runs = repo/"runs/conversationPlans38"
check = "--check" in sys.argv
contract = json.loads((audit/"contract.json").read_bytes())


def publish(name, rows):
    path = audit/name
    if check:
        assert json.loads(path.read_bytes()) == rows
    else:
        with path.open("x") as f:
            json.dump(rows, f, indent=2)
            f.write("\n")


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def counted(name):
    folder = base/name
    src = folder/("requests.jsonl" if name == "returns" else "source.jsonl")
    results = folder/"records.jsonl.gz"
    summary = json.loads((folder/"summary.json").read_bytes())
    assert digest(src) == summary["inputs"] and digest(results) == summary["archive"]
    pack = runs/name
    dense = json.loads((pack/"input4.json").read_bytes())
    log = pack/"input4.jsonl"
    assert dense["trace"] == digest(log) and dense["accepted"] == digest(results)
    assert dense["packed"] == digest(pack/"input4.npz")
    encoded = {row["id"]:row for row in map(json.loads,log.read_bytes().splitlines())}
    assert len(encoded) == dense["rows"]
    n = 0
    active = 0
    seen = set()
    support = Counter()
    texts = set()
    forms = set()
    method = Counter()
    failures = Counter()
    operation = Counter()
    openers = Counter()
    axes = {b["id"]:[0]*5 for b in contract["bank"]}
    pairs = set()
    triples = set()
    num = 0
    group = defaultdict(set)
    prompted = Counter()
    returned = Counter()
    labels = Counter()
    schedule = {r["id"]:r for r in json.loads((audit/"balanced.json").read_bytes())["cases"]}
    with gzip.open(results,"rt") as rf, src.open() as sf:
        for doc, original in zip(map(json.loads,rf), map(json.loads,sf), strict=True):
            assert doc["id"] == original["id"] and not doc["policyUsed"] and doc["split"] == "train"
            n += 1
            if not doc["accepted"]:
                failure = doc.get("failure", {})
                code = failure.get("stage", "not committed")
                if code != "soplang-nlu":
                    code += " " + failure.get("error", "").split("\n")[0][:100]
                failures[code] += 1
                continue
            assert doc["committed"] and doc["reachable"] and doc["spoken"]
            active += 1
            support[doc["parent"]] += 1
            if name not in ("flows", "returns"):
                assert original["say"] == doc["turns"][-1]["say"]
            if doc["kind"] in ("multi", "observe"):
                first, last = doc["turns"]
                assert len(first["calls"]) == 1 and first["calls"][0]["type"] == "tool.profile-ask"
                assert first["reply"] == original["question"]
                assert first["after"]["profile"]["questions"][0]["axis"] == original["axis"]
                assert last["context"]["turns"] == ["user","assistant"]
                openers[first["say"]] += 1
                prompted[original["axis"]] += 1
                intended = original["assignments"] if doc["kind"] == "multi" else [original]
                assert last["after"]["profile"]["axes"] == {a["axis"]:a["score"] for a in intended}
                assert len(last["calls"]) == len(intended) + 2
                key = tuple(sorted(t["axis"] for t in intended))
                if len(key) == 2:
                    assert key not in pairs
                    pairs.add(key)
                if len(key) == 3:
                    assert key not in triples
                    triples.add(key)
            if name == "returns":
                spec = schedule[doc["id"]]
                starter, answer, correction, diagram, restart = doc["turns"]
                assert spec["bankOrder"] == doc["bankOrder"] == original["bankOrder"]
                assert starter["reply"] == spec["first"]
                assert answer["reply"] == spec["second"] and answer["say"] == spec["say"]
                assert answer["after"]["profile"]["axes"] == {spec["axis"]:spec["rating"]}
                assert correction["reply"] == spec["third"]
                switched = correction["after"]["profile"]
                assert not switched["axes"] and switched["questions"][-2]["status"] == "declined"
                assert switched["questions"][-1]["axis"] == spec["nextAxis"]
                assert diagram["after"]["profile"] == switched and len(diagram["after"]["scene"]["objects"]) == 1
                label = diagram["after"]["scene"]["objects"][0]["label"]
                labels[label] += 1
                assert restart["after"]["scene"] == diagram["after"]["scene"]
                assert restart["calls"][-1]["args"]["action"] == "action.resume"
                assert restart["after"]["profile"]["questions"][-2]["status"] == "answered"
                assert restart["after"]["profile"]["questions"][-1]["status"] is None
                assert restart["context"]["turns"] == ["user","assistant"] * 4
                resumed = restart["after"]["profile"]["axes"]
                assert (list(resumed) == [spec["nextAxis"]]) if len(restart["calls"]) == 3 else not resumed
                assert doc["id"]+"#1" not in encoded
                prompted[spec["axis"]] += 1
                returned[spec["nextAxis"]] += 1
            for i, turn in enumerate(doc["turns"]):
                row = doc["id"]+"#"+str(i)
                if row not in encoded:
                    continue
                assert row not in seen
                seen.add(row)
                assert encoded[row]["message"] == sha256(turn["say"].encode()).hexdigest()
                texts.add(turn["say"])
                forms.add(turn["shape"])
                num += len(turn["targets"])
                assert len(turn["targets"]) == len(turn["calls"])+1
                for call in turn["calls"]:
                    op = call["type"]
                    operation[op] += 1
                    if op in ("tool.profile-observe","tool.profile-infer"):
                        axis = call["args"]["axis"].split(".")[1]
                        score = int(call["args"]["score"].split(".")[1])
                        method[op] += 1
                        axes[axis][score-1] += 1
                        group[(axis,score)].add(turn["shape"])
            if name=="flows" and doc["parent"].startswith("mixed."):
                before, interruption, answer, corrected, dropped, link, fact, complete, decline, unknown = doc["turns"]
                axis = doc["axisFirst"]
                assert before["after"]["profile"] == interruption["after"]["profile"]
                assert answer["after"]["profile"]["axes"][axis] != corrected["after"]["profile"]["axes"][axis]
                assert axis not in dropped["after"]["profile"]["axes"]
                assert link["after"]["pending"] == fact["after"]["pending"] and fact["citations"]
                assert complete["after"]["pending"] is None
                start, end = ("obj1","obj2") if doc["parent"] == "mixed.to" else ("obj2","obj1")
                edge = complete["after"]["scene"]["objects"][-1]
                assert (edge["start"],edge["end"]) == (start,end)
                assert decline["after"]["profile"]["questions"][-2]["status"] == "declined"
                assert unknown["after"]["profile"]["questions"][-2]["status"] == "answered"
                assert not unknown["after"]["profile"]["axes"]
    assert seen == set(encoded)
    assert active == summary["total"]["admitted"] and n == summary["total"]["n"]
    assert operation == dense["operations"] and dense["decisions"] == num
    info = {k:v for k,v in dense.items() if k != "menu"}
    info.update(dict(inputHash=digest(src),attempts=n,admitted=active,errors=dict(failures),
        distinctSOPForms=len(forms),distinctMessages=len(texts),reusedOpenings=len(openers),
        highestOpeningMultiplicity=max(openers.values(),default=0)))
    if method:
        forms = {key:[len(group[(key,i)]) for i in range(1,6)] for key in axes}
        info.update(dict(ratings=axes,distinctFormsPerRating=forms,askedFirst=dict(prompted),
                         unorderedPairs=len(pairs),unorderedTriples=len(triples)))
    if name == "returns":
        info.update(switchedTo=dict(returned),distinctDiagramLabels=len(labels),
                    maximumLabelMultiplicity=max(labels.values()),labelsSeenBefore=sum(labels.values())-len(labels))
    print(name,n,active,info["rows"],num,len(pairs),len(triples))
    publish(name+".json",info)


if __name__ == "__main__":
    for cohort in sys.argv[1:]:
        if not cohort.startswith("--"):
            counted(cohort)
