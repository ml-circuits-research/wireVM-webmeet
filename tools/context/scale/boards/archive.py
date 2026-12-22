"""Check and optionally archive complete board training logs and weights."""
import argparse
import hashlib
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
LEDGER = ROOT / "tests/lineage/context/boards"
FAMILY = "board-fit-v1"
MODES = {"wireVSS": ["copied", "relative", "split"], "toolVSS": ["sum"]}


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def validate(mode, source=None):
    records = LEDGER / (mode+".jsonl")
    path = source/"events.jsonl" if source else records
    payload = path.read_bytes()
    rows = list(map(json.loads, payload.splitlines()))
    cfg, result = rows[0], rows[-1]
    schedule = json.loads((LEDGER/"sources.json").read_bytes())["manifest"]
    initial = json.loads((LEDGER/"initial.json").read_bytes())
    assert cfg["mode"] == mode and cfg["contexts"] == MODES[mode]
    assert not cfg["pilot"] and cfg["schedule"] == schedule["index"]
    assert cfg["seed"] == schedule["seed"] and schedule["split"] == "train"
    assert set(cfg["files"]) == {"stream.py", "codec.py", "reblock.py"}
    for name, sha in cfg["files"].items():
        assert digest(HERE/name) == sha
    assert result["complete"] and result["turns"] == schedule["accepted"]
    assert result["decisions"] == schedule["decisions"] and result["updates"] > 0
    assert set(result["losses"]) == set(MODES[mode])
    assert all(math.isfinite(x) and x >= 0 for x in result["losses"].values())
    progress = [r for r in rows[:-1] if "updates" in r]
    for left, right in zip(progress, progress[1:]):
        for key in ("nextWindow", "turns", "decisions", "updates"):
            assert right[key] > left[key]
    for key in ("order", "turns", "decisions", "updates", "losses", "nextWindow"):
        assert progress[-1][key] == result[key]
    produced = [r for r in rows if "archive" in r]
    assert [r["archive"] for r in produced] == [mode+"-"+k+".zip" for k in MODES[mode]]
    files = []
    for r in produced:
        name = r["archive"]
        parent = initial[name]
        assert cfg["parents"] == parent["parents"] and cfg["schedule"] == parent["schedule"]
        assert cfg["seed"] == parent["seed"] and r["sha256"] != parent["sha256"]
        folder = ROOT/"models"/mode/"weights/candidates"
        assert digest(folder/"board-baseline-v1"/name) == parent["sha256"]
        dest = folder/FAMILY/name
        archive = source/name if source else dest
        assert digest(archive) == r["sha256"]
        files.append((archive, dest))
    if source:
        for original, dest in [*files, (path, records)]:
            dest.parent.mkdir(exist_ok=True, parents=True)
            if not dest.exists():
                with dest.open("xb") as f:
                    f.write(original.read_bytes())
            assert digest(dest) == digest(original)
    print(mode, result["order"], result["turns"], result["updates"])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", choices=MODES)
    parser.add_argument("--source", type=Path)
    args = parser.parse_args()
    if args.archive:
        validate(args.archive, args.source or ROOT/"runs"/FAMILY/args.archive)
    else:
        a, b = (validate(k) for k in MODES)
        for field in ("order", "turns", "decisions", "updates", "nextWindow"):
            assert a[field] == b[field]
