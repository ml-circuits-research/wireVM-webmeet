"""Pack previously committed training transactions. Run via pworker only."""
from collections import Counter
from pathlib import Path
import gzip
import json
import subprocess
import sys
import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent))
from fit import digest, pack, read
after_opening = ("infer", "observe", "multi", "neutral", "refusal")


def select(doc):
    assert doc["accepted"] and doc["split"] == "train" and not doc["policyUsed"]
    if doc["kind"] == "entry":
        assert len(doc["turns"]) == 1 and doc["origin"]["source"]["campaign"] == "entryauthor49"
        assert [c["type"] for c in doc["turns"][0]["calls"]] == ["tool.profile-ask"]
        return [0]
    if doc["kind"] in after_opening:
        assert len(doc["turns"]) == 2
        assert doc["turns"][0]["calls"][0]["type"] == "tool.profile-ask"
        return [1]
    if doc["kind"] == "returns":
        assert len(doc["turns"]) == 5
        return [0,2,3,4]  # The first reply is already in the explicit-rating pack.
    assert doc["kind"] in ("knowledge", "plans")
    return list(range(len(doc["turns"])))


def main(data, out):
    src = data / "records.jsonl.gz"
    meta = json.loads((data / "summary.json").read_bytes())
    assert meta["kind"] in after_opening + ("knowledge", "plans", "entry")
    assert digest(src) == meta["archive"]
    with gzip.open(src, "rt") as f:
        docs = [d for d in map(json.loads, f) if d["accepted"]]
    assert len(docs) == meta["total"]["admitted"] == len({d["id"] for d in docs}) and docs
    operations = Counter()
    requested = []
    prefixes = set()
    starters = set()
    repeated_starters = 0
    repeated = 0
    for doc in docs:
        doc["trainTurns"] = select(doc)
        if doc["kind"] == "returns":
            key = doc["turns"][0]["syntax"]
            if key in starters:
                doc["trainTurns"].remove(0)
                repeated_starters += 1
            starters.add(key)
        if doc["kind"] == "plans":
            prefix = []
            fresh = []
            for i, turn in enumerate(doc["turns"]):
                prefix.append((turn["before"], turn["syntax"], json.dumps(turn["calls"]), turn["replySyntax"]))
                key = tuple(prefix)
                if key in prefixes:
                    repeated += 1
                    continue
                prefixes.add(key)
                fresh.append(i)
            assert fresh
            doc["trainTurns"] = fresh
        for i in doc["trainTurns"]:
            operations.update(c["type"] for c in doc["turns"][i]["calls"])
            requested.append((doc["id"]+"#"+str(i), i))
    out.mkdir(parents=True, exist_ok=True)
    prefix = out / "input4"
    audit = prefix.with_suffix(".jsonl")
    memory = []
    codec = here / ("returnEncode.mjs" if docs[0]["kind"] == "returns" else "encode.mjs")
    with subprocess.Popen(["node", codec, audit], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, text=True) as child:
        header = read(child)
        arrays = pack(child, header, docs, memory=memory, retain_atoms=True)
        child.stdin.close()
        assert child.wait() == 0
    assert digest(src) == meta["archive"]
    rows = list(map(json.loads, audit.read_bytes().splitlines()))
    assert len(rows) == len(memory) == len(arrays["lens"]) == len(requested)
    for row, (key, turn) in zip(rows, requested, strict=True):
        assert row["id"] == key and row["turns"] == turn
        assert row["context"]["condition"] == "input4"
        assert ("assistant" in row["context"]["turns"]) == bool(turn)
        assert ("user" in row["context"]["turns"]) == bool(turn)
    assert len(arrays["gold"]) == sum(operations.values()) + len(rows)
    package = prefix.with_suffix(".npz")
    with package.open("xb") as f:
        np.savez_compressed(f, **arrays, memory=np.array(memory, dtype=np.int64))
    with np.load(package) as saved:
        for key, expected in arrays.items():
            assert np.array_equal(saved[key], expected)
        assert np.array_equal(saved["memory"], memory)
    info = dict(menu=header["config"], input="input4", accepted=meta["archive"], trace=digest(audit),
                encoder=digest(codec), packed=digest(package), rows=len(rows),
                parents=len({r["parent"] for r in rows}), withHistory=sum(bool(r["turns"]) for r in rows),
                writer=dict(Counter(r["writer"] for r in rows)), decisions=len(arrays["gold"]),
                operations=dict(operations), messages=len({r["message"] for r in rows}),
                profileOpenersEncodedSeparately=meta["kind"] in after_opening)
    if meta["kind"] == "plans":
        info["identicalTrainingPrefixesSuppressed"] = repeated
    if starters:
        info.update(reusedEarlierReplies=len(docs),duplicateOpeningReadingsExcluded=repeated_starters)
    with prefix.with_suffix(".json").open("x") as f:
        json.dump(info, f, indent=2)
        f.write("\n")
    print({k:v for k,v in info.items() if k != "menu"})


if __name__ == "__main__":
    main(*map(Path, sys.argv[1:]))
