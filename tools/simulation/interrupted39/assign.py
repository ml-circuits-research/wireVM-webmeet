"""Freeze training-only source coordinates. No model, reader or evaluator runs here."""
from collections import Counter
from hashlib import sha256
from pathlib import Path
import gzip
import json
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
BATCHES = ROOT.parent / "sop-llm-dataset/datasets/common/simulation/batches"
ASSIGN = BATCHES / "interrupted39"
ORDER = ("infer", "neutral", "refusal", "returns")
SEED = 731


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def save(path, data):
    with path.open("x") as file:
        file.write(json.dumps(data, indent=2) + "\n")


def write_gzip(path, rows):
    with path.open("xb") as file:
        with gzip.GzipFile(filename="", mode="wb", fileobj=file, mtime=0) as stream:
            for row in rows:
                stream.write((compact(row) + "\n").encode())


def project(turn):
    return {k: turn[k] for k in ("say", "syntax", "calls", "reply", "replySyntax")}


def profile(snapshot):
    return dict(questions=[[q[k] for k in ("axis", "prompt", "status")] for q in snapshot["questions"]],
                observations=[[o[k] for k in ("axis", "score", "basis")] for o in snapshot["observations"]])


def select():
    pool, visitors, sources = [], [], {}
    contract = json.loads((ROOT / "tests/lineage/simulation/conversationPlans38/contract.json").read_bytes())
    for name in ORDER:
        home = BATCHES / "conversationPlans38" / name
        path = home / "records.jsonl.gz"
        summary = json.loads((home / "summary.json").read_bytes())
        assert summary["archive"] == digest(path)
        assert summary["contract"] == sha256(compact(contract).encode()).hexdigest()
        count, axes = 0, set()
        with gzip.open(path) as file:
            for index, doc in enumerate(map(json.loads, file)):
                if not doc["accepted"]:
                    continue
                assert doc["split"] == "train" and not doc["policyUsed"]
                assert doc["committed"] and doc["reachable"] and doc["spoken"]
                assert doc["kind"] == name and doc["contract"] == contract["dataset"]
                count += 1
                turns = doc["turns"]
                axes.add(doc["axisFirst"])
                ref = dict(file=name, index=index, id=doc["id"])
                if name == "returns":
                    draw = turns[3]
                    assert [c["type"] for c in draw["calls"]] == ["tool.draw-node"]
                    assert not turns[2]["after"]["scene"]["objects"]
                    pool.append(dict(ref=ref, draw=project(draw), scene=draw["after"]["scene"]))
                    continue
                opener, answer = turns
                assert [c["type"] for c in opener["calls"]] == ["tool.profile-ask"]
                assert not opener["after"]["scene"]["objects"]
                kinds = ["tool.profile-close"] + (["tool.profile-infer"] if name == "infer" else [])
                assert [c["type"] for c in answer["calls"]] == kinds + ["tool.profile-ask"]
                visitors.append(dict(ref=ref, axis=doc["axisFirst"], parent=doc["parent"],
                                     reader=doc["reader"], contract=doc["contract"],
                                     opener=project(opener), answer=project(answer),
                                     expected=profile(answer["after"]["profile"])))
        assert count == summary["total"]["admitted"]
        sources[name] = dict(path=str(path.relative_to(ASSIGN.parent)), sha256=summary["archive"],
                             admitted=count, axes=len(axes))
    assert [s["admitted"] for s in sources.values()] == [2118, 1720, 432, 429]
    return visitors, pool, sources


def permutation(n, purpose):
    return sorted(range(n), key=lambda i: sha256(f"{SEED}/{purpose}/{i}".encode()).digest())


def build():
    visitors, pool, sources = select()
    # Permute source positions only. No labels, syntax, document IDs or scores enter this choice.
    slots = permutation(len(visitors), "position")
    deck = permutation(len(pool), "donor")
    rows = []
    for i, visitor in enumerate(visitors):
        donor = pool[deck[slots[i] % len(deck)]]
        row = dict(id=f"interrupted39-{i:04}", visitor=visitor["ref"], donor=donor["ref"])
        rows.append(row)
        visitor.update(id=row["id"], drawing=donor)
    uses = Counter(r["donor"]["index"] for r in rows)
    info = dict(split="train", order=list(ORDER[:-1]), sourceRoot="datasets/common/simulation/batches",
                sources=sources, seed=SEED, donorTurn=3, visitorTurns=[0, 1], supervisedTurns=[2],
                assignments=len(rows), distinctDrawings=len(uses),
                distinctDrawingReplies=len({d["draw"]["reply"] for d in pool}),
                donorFrequency={str(k): n for k, n in sorted(Counter(uses.values()).items())})
    return info, rows, visitors


def load(freeze=False):
    info, rows, visitors = build()
    archive = ASSIGN / "assignments.jsonl.gz"
    manifest = ASSIGN / "manifest.json"
    if freeze:
        write_gzip(archive, rows)
    info["assignmentsSha256"] = digest(archive)
    if freeze:
        save(manifest, info)
    assert info == json.loads(manifest.read_bytes())
    with gzip.open(archive) as stream:
        assert rows == list(map(json.loads, stream))
    return visitors, info


if __name__ == "__main__":
    assert sys.argv[1:] in ([], ["--freeze"])
    print(load(bool(sys.argv[1:]))[1])
