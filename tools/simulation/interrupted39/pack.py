"""Convert the accepted replay streams to the shared input4 tensor format on pworker CPU."""
from collections import Counter
from pathlib import Path
from hashlib import sha256
import gzip
import json
import subprocess
import sys

import numpy as np
from assign import ASSIGN, HERE, ROOT, save, digest, compact

sys.path.insert(0, str(HERE.parent))
from fit import pack, read


def file_json(path):
    return json.loads(path.read_bytes())


def validate(folder):
    manifest = file_json(ASSIGN / "manifest.json")
    report = file_json(folder / "replay.json")
    assert report["assignments"] == manifest["assignmentsSha256"] == digest(ASSIGN / "assignments.jsonl.gz")
    assert report["audit"] == digest(folder / "receipts.jsonl.gz")
    assert report["trace"] == digest(folder / "input4.jsonl")
    with gzip.open(folder / "receipts.jsonl.gz") as audit, gzip.open(ASSIGN / "assignments.jsonl.gz") as labels:
        records = []
        for rec, assignment in zip(map(json.loads, audit), map(json.loads, labels), strict=True):
            assert rec["id"] == assignment["id"]
            assert rec["kind"] == assignment["visitor"]["file"]
            if not rec["admitted"]:
                assert rec["failure"]
                continue
            assert rec["trace"]["turns"] == 2
            assert rec["trace"]["context"]["turns"] == ["user", "assistant", "user", "assistant"]
            assert rec["trace"]["context"]["condition"] == "input4"
            assert rec["closed"] == ("declined" if rec["kind"] == "refusal" else "answered")
            assert (rec["score"] is not None) == (rec["kind"] == "infer")
            records.append(rec)
    assert len(records) == report["admitted"]
    with (folder / "input4.jsonl").open() as trace:
        assert [r["trace"] for r in records] == list(map(json.loads, trace))
    return records, report


def check_targets(records, arrays, menu):
    constants = file_json(ROOT / "tests/lineage/simulation/product38/menu.json")["constants"]
    classes = file_json(ROOT / "tests/lineage/simulation/coverage/classes.json")["classes"]
    assert len(records) == len(arrays["lens"]) == len(arrays["memory"])
    assert not arrays["dev"].any() and len(constants) == menu["constants"]
    offset = before = 0
    operations = Counter()
    for i, record in enumerate(records):
        count = 4 if record["kind"] == "infer" else 3
        group = arrays["gold"][before:before+count]
        before += count
        assert all(group[:, 0] == i)
        assert sha256(compact(group[:, 1:].tolist()).encode()).hexdigest() == record["targets"]
        ops = [menu["ops"][x] or "STOP" for x in group[:, 2]]
        assert ops == (["tool.profile-close"] + (["tool.profile-infer"] if count == 4 else []) +
                       ["tool.profile-ask", "STOP"])
        operations.update(ops)
        memory = arrays["memory"][i]
        assert memory == record["trace"]["context"]["world"]
        wires = arrays["wire"][offset:offset+memory]
        world = Counter(classes[t] for t in arrays["types"][wires])
        assert world["draw.node"] == world["profile.question"] == 1
        assert not world["profile.answer"] and not world["profile.observation"]
        q = wires[group[0, 3] - len(constants)]
        assert classes[arrays["types"][q]] == "profile.question"
        start, end = arrays["offset"][q:q+2]
        axis, = arrays["edges"][start:end, 0]
        assert constants[axis]["id"] == "axis." + record["axis"]
        if record["kind"] == "infer":
            assert axis == group[1, 3]
            assert constants[group[1, 4]]["id"] == "score." + str(record["score"])
        assert arrays["lens"][i] == record["totalPositions"]
        offset += arrays["lens"][i]
    assert before == len(arrays["gold"]) and offset == len(arrays["wire"])
    return operations


def main(folder):
    records, report = validate(folder)
    paths = [folder / f"symbols-{i}.jsonl" for i in range(report["workers"])]
    memory = []
    with subprocess.Popen(["node", HERE / "packed.mjs", *paths], stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, text=True) as child:
        header = read(child)
        batches = ({"next": True} for _ in records)
        arrays = pack(child, header, batches, memory=memory, retain_atoms=True)
        child.stdin.close()
        assert child.wait() == 0
    arrays["memory"] = np.asarray(memory, dtype=np.int64)
    operations = check_targets(records, arrays, header["config"])
    target = folder / "input4.npz"
    with target.open("xb") as file:
        np.savez_compressed(file, **arrays)
    with np.load(target, allow_pickle=False) as zipfile:
        for name, arr in arrays.items():
            assert np.array_equal(zipfile[name], arr)
    info = dict(menu=header["config"], input="input4", accepted=report["audit"], trace=report["trace"],
                encoder=digest(HERE / "replay.mjs"), packed=digest(target), rows=len(records),
                decisions=len(arrays["gold"]), operations=operations, withHistory=len(records),
                parents=len({r["trace"]["parent"] for r in records}),
                messages=len({r["trace"]["message"] for r in records}),
                positions=[int(arrays["lens"].min()), int(arrays["lens"].max())])
    save(folder / "input4.json", info)
    print({k: v for k, v in info.items() if k != "menu"})


if __name__ == "__main__":
    main(Path(sys.argv[1]))
