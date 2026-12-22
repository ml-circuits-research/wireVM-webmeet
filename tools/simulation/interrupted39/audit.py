"""Check the compact replay audit against the frozen training-only references."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import argparse
import gzip
import json
from shutil import copyfileobj

from assign import HERE, ROOT, load, save, digest, compact

OUT = ROOT / "tests/lineage/simulation/interrupted39"


def sha(text):
    return sha256(text.encode()).hexdigest()


def inspect(folder):
    visitors, manifest = load()
    rows = Counter()
    failures = Counter()
    axes = {name: Counter() for name in manifest["order"]}
    directions = Counter()
    messages = set()
    donors = set()
    decisions = 0
    positions, history = [], []
    trace = sha256()
    with gzip.open(folder / "receipts.jsonl.gz") as records:
        for src, r in zip(visitors, map(json.loads, records), strict=True):
            assert src["id"] == r["id"] and src["ref"]["file"] == r["kind"]
            assert src["axis"] == r["axis"]
            if not r["admitted"]:
                failures[r["failure"]["stage"]] += 1
                continue
            t, answer = r["trace"], src["answer"]
            assert t["input"] == sha(answer["syntax"]) and t["message"] == sha(answer["say"])
            assert t["labels"] == sha(compact(answer["calls"]))
            assert t["parent"] == src["parent"] and t["turns"] == 2
            assert t["context"]["turns"] == ["user", "assistant", "user", "assistant"]
            assert t["context"]["condition"] == "input4"
            expected = [src["opener"], src["drawing"]["draw"], answer]
            assert r["replies"] == sha(compact([t["replySyntax"] for t in expected]))
            assert r["closed"] == src["expected"]["questions"][0][2]
            if r["kind"] == "infer":
                assert src["expected"]["observations"] == [[r["axis"], r["score"], "inferred"]]
                directions[str(r["score"])] += 1
            else:
                assert not src["expected"]["observations"] and r["score"] is None
            decisions += len(answer["calls"]) + 1
            trace.update((compact(t) + "\n").encode())
            messages.add(t["message"])
            positions.append(r["totalPositions"])
            history.append(t["context"]["history"])
            donors.add(src["drawing"]["ref"]["id"])
            rows[r["kind"]] += 1
            axes[r["kind"]][r["axis"]] += 1
    return dict(attempts=len(visitors), admitted=sum(rows.values()), failures=failures,
                rows=rows, distinctDonors=len(donors), distinctMessages=len(messages),
                decisions=decisions, scores=directions, axes={k:len(v) for k,v in axes.items()},
                axisRanges={k:[min(v.values()), max(v.values())] for k,v in axes.items()},
                positions=[min(positions), max(positions)], history=[min(history), max(history)],
                assignments=manifest["assignmentsSha256"], audit=digest(folder / "receipts.jsonl.gz"),
                trace=trace.hexdigest())


def proof(folder):
    checked = inspect(folder)
    meta = json.loads((folder / "input4.json").read_bytes())
    assert checked["admitted"] == meta["rows"] == meta["withHistory"]
    assert checked["audit"] == meta["accepted"]
    assert checked["positions"] == meta["positions"] and checked["decisions"] == meta["decisions"]
    assert checked["trace"] == meta["trace"] == digest(folder / "input4.jsonl")
    assert checked["distinctMessages"] == meta["messages"]
    assert meta["packed"] == digest(folder / "input4.npz")
    return dict(**checked, input=meta["input"], dataset=meta["menu"]["dataset"],
                operations=meta["operations"], packed=meta["packed"],
                bytes={p.name:p.stat().st_size for p in sorted(folder.glob("input4.*"))},
                replay=meta["encoder"])


def check_parents(folder):
    # Parent traces are generated local artifacts. Their hashes are pinned in the fit receipt.
    fit = ROOT / "models/wireVSS/weights/candidates/mass38/wireVSS-mass38-pairs-731.json"
    coverage = json.loads(fit.read_bytes())["coverage"]
    before = []
    for kind in ("infer", "neutral", "refusal"):
        name = "conversationPlans38/" + kind
        source = folder / name / "input4.jsonl"
        assert digest(source) == coverage[name]["trace"]
        with source.open() as stream:
            before.extend(map(json.loads, stream))
    keys = ("input", "message", "labels", "parent", "operation", "prefix")
    with gzip.open(OUT / "receipts.jsonl.gz") as stream:
        for base, receipt in zip(before, map(json.loads, stream), strict=True):
            if receipt["admitted"]:
                assert all(base[k] == receipt["trace"][k] for k in keys)
    print(f"Verified parent row order and labels for {len(before)} assignments.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--record", type=Path, help="Record a completed pack once.")
    parser.add_argument("--verify", type=Path, help="Check a regenerated pack against the audit.")
    parser.add_argument("--parents", type=Path, help="Compare to the three original packed traces in runs.")
    opts = parser.parse_args()
    if opts.record:
        report = proof(opts.record)
        OUT.mkdir(exist_ok=True, parents=True)
        with (opts.record / "receipts.jsonl.gz").open("rb") as source:
            with (OUT / "receipts.jsonl.gz").open("xb") as dest:
                copyfileobj(source, dest)
        save(OUT / "summary.json", report)
    report = json.loads((OUT / "summary.json").read_bytes())
    assert report["replay"] == digest(HERE / "replay.mjs")
    for key, value in inspect(OUT).items():
        assert report[key] == value, key
    if opts.verify:
        assert proof(opts.verify) == report
    if opts.parents:
        check_parents(opts.parents)
    print(report)
