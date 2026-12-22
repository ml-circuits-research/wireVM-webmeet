"""Verify and count the frozen objective by decision, including STOP."""
from pathlib import Path
from hashlib import sha256
import json
import sys

root=Path(__file__).resolve().parents[2]
dest=root/"tests/lineage/simulation/score-loss"
digest=lambda p:sha256(p.read_bytes()).hexdigest()
lines=["# Where the frozen policy incurs loss", "",
       "Quantized target weights, teacher-forced replay on training only. Every command, argument and STOP "
       "is included. The score is a single pointer inside an observation. Weighting matches the training "
       "example schedule. Update share averages loss within each original batch in first-pass order, then "
       "sums the batches. These are losses at the final weights, not historical gradients or prediction accuracy.",
       "", "| Policy | Training subset | Decisions | Score choices | All weighted loss | Score loss | Loss share | Update share |",
       "|---|---|---:|---:|---:|---:|---:|---:|"]
for mode,arm in [("toolVSS","sum"),("wireVSS","copied")]:
    key=f"{mode}-target-{arm}"
    meta=json.loads((dest/(key+".json")).read_bytes())
    raw=dest/(key+".jsonl")
    assert digest(raw)==meta["raw"] and meta["code"]==digest(Path(__file__).with_name("score-loss.py"))
    assert meta["weights"]==digest(root/"models"/mode/"weights/candidates/consensus-v1"/(key+".zip"))
    rows=list(map(json.loads,raw.read_bytes().splitlines()))
    assert [row["id"] for row in rows]==list(range(meta["decisions"]))
    assert len(set(r["turn"] for r in rows))==4545
    for panel, subset in [("All",rows),("Interview",[r for r in rows if r["turn"]<510])]:
        def total(score,normalize):
            return sum((r["score"] or 0 if score else r["operation"]+sum(r["arguments"])) *
                       r["weight"] / (r["decisions"] if normalize else 1) for r in subset)
        all_loss, score_loss = total(False, False),total(True, False)
        count=sum(r["score"] is not None for r in subset)
        assert count==1325 and 0<score_loss<all_loss
        lines.append(f"| [{mode}]({key}.jsonl) | {panel} | {len(subset)} | {count} | {all_loss:.2f} | "
                     f"{score_loss:.2f} | {score_loss/all_loss:.2%} | {total(True,True)/total(False,True):.2%} |")
lines+=["","Interview batches contain four examples and rehearsal batches contain up to 32. "
        "A high residual loss can mean a choice is hard to learn. It cannot measure the effect "
        "of upweighting that choice. The actual test of such a change needs matched retraining."]
body="\n".join(lines)+"\n"
if "--check" in sys.argv: assert (dest/"README.md").read_text()==body
else:
    with (dest/"README.md").open("x") as f:f.write(body)
print("\n".join(lines[6:10]))
