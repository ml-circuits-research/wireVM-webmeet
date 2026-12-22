"""A paired continuation from interleaved-v1. No changes to inference."""
from collections import Counter
from pathlib import Path
from hashlib import sha256
import argparse
import gzip
import json

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT.parent/"sop-llm-dataset/datasets/common/simulation"
LEDGER = ROOT/"tests/lineage/simulation/abstention.json"
FAMILY = "abstain-v1"


def digest(b):
    return sha256(b).hexdigest()


def evidence():
    entries, pointers, sources = [], {}, {}
    counts = Counter()
    for key in ["008", "016"]:
        folder = DATA/"batches"/("tables-v1-"+key)
        log = (DATA/"tables/tables-v1"/("group-"+key)/"evidence.jsonl").read_bytes()
        evidence = {(r["visitor"],r["key"]):r for r in map(json.loads, log.splitlines())}
        data = gzip.decompress((folder/"records.jsonl.gz").read_bytes())
        assert digest(data) == json.loads((folder/"manifest.json").read_bytes())["sha256"]
        sources[key] = dict(evidence=digest(log), turns=digest(data))
        counts["beforeReplay"] += sum(
            r["claims"][0]["sheet"] is None and r["claims"][0]["pair"]=="bothAbstain" for r in evidence.values())
        for session in map(json.loads, data.splitlines()):
            assert session["accepted"] and session["split"] == "train"
            for t in session["turns"]:
                item = evidence[session["visitor"],t["label"]]
                a = item["claims"][0]
                assert a["primary"] and a["axis"] == item["id"] == t["open"]["axis"]
                assert item["visitor"] == session["visitor"]
                assert digest(t["say"].encode()) == item["replyHash"]
                empty = a["sheet"] is None and a["pair"] == "bothAbstain"
                if empty:
                    assert a["opus"] == a["sol"] == "abstained" and a["value"] is None
                    counts["verified"] += 1
                steps = t["steps"]
                assert steps[0]["call"]["type"] == "tool.profile-close"
                assert steps[-1]["call"]["type"] == "tool.profile-ask"
                axes = []
                for s in steps[1:-1]:
                    assert s["call"]["type"] in ("tool.profile-observe","tool.profile-infer")
                    axis = s["call"]["args"]["axis"].removeprefix("axis.")
                    pointer = s["target"][2]
                    assert pointer == pointers.setdefault(axis,pointer)
                    axes.append(axis)
                assert not empty or item["id"] not in axes
                if axes:
                    counts["firstObservation"] += 1
                    if empty:counts["otherAxes"] += 1
                elif empty:
                    counts["ask" if t["complete"] else "partial"] += 1
                entries.append(dict(turn=len(entries)+510, visitor=item["visitor"], key=t["label"], axis=item["id"],
                                    complete=t["complete"], empty=empty, observations=axes))
    assert len(entries) == 862 and len(set(pointers.values())) == len(pointers) == 54
    assert counts["verified"] == counts["ask"] + counts["partial"] + counts["otherAxes"]
    return dict(split="train",counts=dict(counts),sources=sources,pointers=pointers,rows=entries)


def prepare(menu, gold, mask, weights, ids, prior, ledger):
    import numpy as np
    out = dict(prior)
    offsets = np.searchsorted(gold[:,0], np.arange(1373))
    assert np.all(np.diff(gold[:,0]) >= 0)
    q = menu["ops"].index("tool.profile-ask")
    done = menu["ops"].index("tool.profile-close")
    empty, first, excluded = [], [], []
    for r in ledger["rows"]:
        lo, hi = offsets[r["turn"]:r["turn"]+2]
        assert hi-lo == len(r["observations"])+3
        assert (gold[lo,2],gold[hi-2,2],gold[hi-1,2]) == (done,q,0)
        for i, axis in enumerate(r["observations"], lo+1):
            assert gold[i,2] in ids and gold[i,3] == ledger["pointers"][axis]
        if r["observations"]:
            first.append(lo+1)
        elif r["empty"] and r["complete"]:
            assert mask[lo+1] and gold[lo+1,2] == q
            empty.append(lo+1)
        if r["empty"] and not r["complete"]:
            end = hi-2
            assert not mask[end] and gold[end,2] == q
            axis = ledger["pointers"][r["axis"]]
            assert axis not in out.get(end, ())
            out[end] = tuple(sorted([*out.get(end,()),axis]))
            excluded.append(int(end))
    assert len(empty) == ledger["counts"]["ask"] and len(first) == ledger["counts"]["firstObservation"]
    common = weights.copy()
    mass = weights[first].sum(dtype=float) + weights[empty].sum(dtype=float)
    for positions in [first, empty]:
        common[positions] *= mass/(2*weights[positions].sum(dtype=float))
        np.testing.assert_allclose(common[positions].sum(dtype=float), mass/2, rtol=1e-6)
    np.testing.assert_allclose(common.sum(dtype=float), weights.sum(dtype=float), rtol=1e-6)
    stats = dict(exactEmpty=len(empty), observed=len(first), excludeAtPartial=len(excluded),
                 originalEmptyMass=float(weights[empty].sum()), balancedEmptyMass=mass/2)
    return common, out, stats


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["wireVSS","toolVSS"], nargs="?")
    parser.add_argument("--audit",action="store_true")
    args = parser.parse_args()
    ledger = evidence()
    print(ledger["counts"],flush=True)
    raw = json.dumps(ledger,separators=(",",":"))+"\n"
    if args.audit and not LEDGER.exists():
        with LEDGER.open("x") as file:file.write(raw)
    assert LEDGER.read_text() == raw
    if not args.audit:
        assert args.mode
        from continue_fit import train
        train(args.mode, ledger, prepare)
