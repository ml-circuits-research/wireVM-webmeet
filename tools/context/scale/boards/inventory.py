"""Project the full training replay into a portable, recountable event ledger."""
import csv
import gzip
import json
import sys
from collections import Counter
from hashlib import sha256
from pathlib import Path

ROOT = Path(__file__).resolve().parents[4]
TARGET = ROOT/"tests/lineage/context/boards"
RAW = ROOT/"runs/boards-v1"
BLOCKS = ROOT/"runs/board-blocks-v1"
HEAD = "part index source session turn size result objects edges slots operations decisions wirePositions toolPositions".split()


def pack():
    TARGET.mkdir(parents=True, exist_ok=True)
    info = json.loads((BLOCKS/"manifest.json").read_bytes())
    assert info["split"] == "train" and not info["pilot"] and info["shards"] == 32
    sources = {}
    with (TARGET/"training.tsv.gz").open("xb") as dest, gzip.GzipFile(fileobj=dest, mode="wb", mtime=0, compresslevel=5) as output:
        output.write(("\t".join(HEAD)+"\n").encode())
        for i in range(info["shards"]):
            part = f"part-{i:02}"
            src = RAW/part
            counts = json.loads((src/"summary.json").read_bytes())
            assert not counts["inference"] and counts["accepted"] == counts["packed"]
            h = sha256()
            n = Counter()
            with (src/"events.jsonl").open("rb") as f:
                for line in f:
                    h.update(line)
                    r = json.loads(line)
                    ok = r["accepted"]
                    mix = r.get("mix", {})
                    w, t = (r.get(m, {}) for m in ("wireVSS", "toolVSS"))
                    if ok:
                        assert w["decisions"] == t["decisions"]
                    result = "accepted" if ok else r["reason"]
                    n[result] += 1
                    values = [i, r["index"], r["source"], r["session"], r["turn"], r["size"], result,
                              mix.get("totalObjects", ""), mix.get("edges", ""), ",".join(map(str, mix.get("slots", []))),
                              ",".join(r.get("ops", [])), w.get("decisions", "") if ok else "",
                              w.get("positions", ""), t.get("positions", "")]
                    assert len(values) == len(HEAD) and not any(set(str(x)) & set("\t\r\n") for x in values)
                    output.write(("\t".join(map(str, values))+"\n").encode())
            assert sum(n.values()) == counts["requests"] and n.pop("accepted") == counts["accepted"]
            assert dict(n) == counts["drops"]
            sources[part] = dict(sha256=h.hexdigest(), bytes=counts["eventBytes"], schedule=counts["scheduleSha256"])
    with (TARGET/"sources.json").open("x") as f:
        json.dump(dict(manifest=info, events=sources,
                       ledger=sha256((TARGET/"training.tsv.gz").read_bytes()).hexdigest()), f, indent=2)
        f.write("\n")


def recount():
    meta = json.loads((TARGET/"sources.json").read_bytes())
    path = TARGET/"training.tsv.gz"
    assert sha256(path.read_bytes()).hexdigest() == meta["ledger"]
    info = meta["manifest"]
    bits = bytearray(info["requests"])
    counts = Counter()
    decisions = 0
    positions = {k: Counter() for k in ("wirePositions", "toolPositions")}
    with gzip.open(path, "rt") as f:
        for row in csv.DictReader(f, delimiter="\t"):
            i = int(row["index"])
            assert 0 <= i < len(bits) and not bits[i]
            bits[i] = 1
            counts[row["result"]] += 1
            if row["result"] != "accepted":
                continue
            decisions += int(row["decisions"])
            for k, v in positions.items():
                v[int(row[k])] += 1
    assert all(bits) and counts["accepted"] == info["accepted"] and decisions == info["decisions"]
    lines = ["# Enlarged boards in the training split", "",
             "Seed 731, 32 shards. The VM replayed the original training labels on enlarged boards. "
             "No model predicted the commands here. These counts measure eligibility for another training pass. "
             "They are unrelated to the accuracy of the editor.", "",
             f"Of {len(bits):,} attempted turns, {info['accepted']:,} were retained with {decisions:,} decisions "
             "including STOP. Each accepted turn passed in both editors. A rejected enlargement does not discard "
             "the original example from its historical training split.", "",
             "| Result | Turns |", "|---|---:|"]
    for reason, value in counts.most_common():
        lines.append(f"| {reason} | {value:,} |")
    lines += ["", "## Realized context sizes", "",
              "Positions include all prefix wires and the complete supervised program. Counts over each "
              "position are cumulative, so a turn over 4,000 is also over 1,000.", "",
              "| Policy | Minimum | Maximum | Over 256 | Over 1,000 | Over 4,000 |", "|---|---:|---:|---:|---:|---:|"]
    for k, v in positions.items():
        assert sum(v.values()) == info["accepted"] and max(v) <= 4096
        numbers = [min(v), max(v), *[sum(n for i, n in v.items() if i > cap) for cap in (256, 1000, 4000)]]
        lines.append("| "+k[:-9]+"VSS | "+" | ".join(f"{n:,}" for n in numbers)+" |")
    lines += ["", "The [training ledger](training.tsv.gz) records each attempted training index, source, "
              "session, requested additions, decision or rejection, real sizes, target slots and operations. "
              "[Hashes](sources.json) identify the full per-shard events retained under runs/boards-v1 "
              "and the common schedule in runs/board-blocks-v1. Rerun "
              "`python3 -B tools/context/scale/boards/inventory.py` to reproduce this table from the ledger. "
              "Use --pack only to archive a fresh replay. Identity checks favor operations that preserve "
              "meaning when unrelated objects are added, so the accepted distribution is selective."]
    text = "\n".join(lines)+"\n"
    if "--pack" in sys.argv:
        with (TARGET/"README.md").open("x") as f:
            f.write(text)
    else:
        assert (TARGET/"README.md").read_text() == text
    print(text)


if __name__ == "__main__":
    if "--pack" in sys.argv:
        pack()
    recount()
