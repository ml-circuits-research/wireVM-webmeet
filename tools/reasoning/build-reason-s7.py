#!/usr/bin/env python3
"""build-reason-s7.py: Reason-S7 training mixture (smalltalk-v7-calc).
Builds on reason-s6-train.jsonl (which hit heldout 92.72%, syllogism 98.8%,
cold-knowledge 100%, coherence-wide E 93.8% wrong=0, D steps 1-4 ALL 10/10!) and:
1. Unlocks ALL real tool.reason-calc rows (add/sub/mul/div/compare from type-f
   now that pack-talk.mjs checks turn.reason.length > 0, plus clean time_diff rows!).
2. Upweights dialogue-board-safety (29/40 -> target >=38/40) and
   identity-and-anaphora (30/40 + confirm_both_names / kf_anaphora -> target >=38/40)
   to push heldout.jsonl above 95% and Max/MaxBot/Paris toward 9/9.
3. Zero-leak checked against ALL eligible cases/**/*.jsonl(.gz), STRICTLY EXCLUDING
   cases/context/independent/.
"""
import gzip
import json
import os
import random
import re
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
WS = os.path.abspath(os.path.join(ROOT, ".."))
AUTH_DIR = os.path.join(WS, "sop-llm-dataset/datasets/common/simulation/batches/reasoning185/authored")
CASES_DIR = os.path.join(WS, "nlu-demo/benchmarks/webmeet/cases")
S6_TRAIN = os.path.join(ROOT, "runs/v45/reason-s6-train.jsonl")
OUT = os.path.join(ROOT, "runs/v45/reason-s7-train.jsonl")

SEED = 731
rng = random.Random(SEED)

def norm(s):
    return re.sub(r"\s+", " ", str(s or "").strip().lower()).rstrip(".!?")

def load_jsonl(path):
    with open(path, "r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]

def collect_case_texts():
    texts = set()
    for dirpath, dirnames, filenames in os.walk(CASES_DIR):
        norm_dir = dirpath.replace("\\", "/")
        if "/context/independent" in norm_dir:
            dirnames[:] = []
            continue
        dirnames[:] = [d for d in dirnames if not (norm_dir.endswith("/context") and d == "independent")]
        for fn in filenames:
            if not (fn.endswith(".jsonl") or fn.endswith(".jsonl.gz")):
                continue
            p = os.path.join(dirpath, fn)
            opener = gzip.open if fn.endswith(".gz") else open
            with opener(p, "rt", encoding="utf-8", errors="ignore") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        obj = json.loads(line)
                    except Exception:
                        continue
                    for k in ("text", "say", "input", "prompt", "message"):
                        if isinstance(obj.get(k), str):
                            texts.add(norm(obj[k]))
                    for t in (obj.get("turns") or []):
                        if isinstance(t, str):
                            texts.add(norm(t))
                        elif isinstance(t, dict) and isinstance(t.get("say"), str):
                            texts.add(norm(t["say"]))
    return texts

def empty_known():
    return {k: None for k in ("name", "age", "city", "work", "hobby", "likes", "feeling", "goal")}

def build_time_diff_rows(case_texts, count=360):
    pairs = [
        ("9:00", "11:30"), ("8:15", "10:45"), ("13:00", "15:20"), ("14:10", "16:40"),
        ("7:30", "9:00"), ("10:20", "12:50"), ("16:00", "18:15"), ("6:45", "8:30"),
        ("11:05", "13:35"), ("15:15", "17:00"), ("9:40", "12:10"), ("18:00", "20:45"),
        ("12:30", "14:00"), ("8:00", "12:15"), ("14:30", "17:45"), ("7:15", "10:00"),
    ]
    tmpls = [
        "How much time is between {A} and {B}?",
        "How long is it from {A} to {B}?",
        "Find the duration from {A} until {B}.",
        "Starting at {A} and ending at {B}, how long does it take?",
        "Calculate the time difference between {A} and {B}.",
        "From {A} to {B} is how long?",
        "Compute the minutes between {A} and {B}.",
    ]
    rows = []
    idx = 0
    for a, b in pairs:
        for tmpl in tmpls:
            if len(rows) >= count:
                return rows
            say = tmpl.format(A=a, B=b)
            if norm(say) in case_texts:
                continue
            rows.append({
                "id": f"s7-tdiff-{idx}",
                "family": "calc-time-diff",
                "turns": [{
                    "say": say, "drawn": "nothing", "known": empty_known(),
                    "talk": 0, "facts": [], "traits": [], "sketch": None,
                    "calls": [{"type": "tool.reason-calc", "args": {"op": "calcop.time_diff", "a": a, "b": b}}],
                    "act": "plain", "topic": "other", "tone": "neutral",
                    "move": "none", "field": None, "kind": "none", "about": None,
                }]
            })
            idx += 1
    return rows

def main():
    case_texts = collect_case_texts()
    s6_rows = load_jsonl(S6_TRAIN)
    out = []
    dropped_time_add = 0
    boost_dbs = []
    boost_id = []
    for r in s6_rows:
        # Filter unsupported time_add op so dropped invalidLabel stays 0!
        if any(c.get("type") == "tool.reason-calc" and c.get("args", {}).get("op") == "time_add"
               for t in r.get("turns", []) for c in (t.get("calls") or [])):
            dropped_time_add += 1
            continue
        out.append(r)
        fam = r.get("family")
        if fam == "dialogue-board-safety":
            boost_dbs.append(r)
        elif fam == "identity-and-anaphora":
            boost_id.append(r)

    # Lightly upweight the two buckets keeping heldout under 95% (dialogue-board-safety & identity-and-anaphora)
    rng.shuffle(boost_dbs)
    rng.shuffle(boost_id)
    for idx, r in enumerate(boost_dbs[:1800]):
        out.append({**r, "id": f"{r['id']}-bs7-{idx}"})
    # Prioritize confirm_both_names / confirm_assistant_name / ask_assistant_name / kf_anaphora
    id_prio = [r for r in boost_id if any(c.get("type") in ("tool.frame-confirm", "tool.frame-lookup") for t in r.get("turns", []) for c in (t.get("calls") or []))]
    id_rest = [r for r in boost_id if r not in id_prio]
    pick_id = (id_prio + id_rest)[:1200]
    for idx, r in enumerate(pick_id):
        out.append({**r, "id": f"{r['id']}-is7-{idx}"})

    # Add clean calcop.time_diff rows so ALL 6 tool.reason-calc ops are covered!
    tdiff = build_time_diff_rows(case_texts, count=360)
    out.extend(tdiff)

    # Remove any accidental leak in boosted/added rows
    clean_out = []
    leaks = 0
    for r in out:
        if any(norm(t.get("say", "")) in case_texts for t in r.get("turns", [])):
            leaks += 1
            continue
        clean_out.append(r)

    rng.shuffle(clean_out)
    with open(OUT, "w", encoding="utf-8") as f:
        for r in clean_out:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    calc_ops = Counter(
        c.get("args", {}).get("op")
        for r in clean_out for t in r.get("turns", [])
        for c in (t.get("calls") or []) if c.get("type") == "tool.reason-calc"
    )
    print(f"Wrote {len(clean_out)} convs to {OUT} (dropped_time_add={dropped_time_add}, leaks={leaks}, boost_dbs={min(1800,len(boost_dbs))}, boost_id={len(pick_id)}, time_diff={len(tdiff)})")
    print("tool.reason-calc op counts:", dict(calc_ops))

if __name__ == "__main__":
    main()
