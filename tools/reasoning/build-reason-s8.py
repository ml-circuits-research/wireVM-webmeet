#!/usr/bin/env python3
"""build-reason-s8.py: Reason-S8 training mixture on smalltalk-v8 menu.
Reads strictly from committed sop-llm-dataset batches:
  - smalltalk-coherence186/authored/coherence-s8-supplements.jsonl (23,315 oracle-verified v8 rows)
  - smalltalk-coherence186/authored/type-{a,b,c,d,e,f,g}-*.jsonl (keeping upgraded v8 logic clean)
  - reasoning185/authored/*.jsonl (core Slice 1 + 2 reasoning skills & safety)
  - smalltalk181/fit/train.jsonl.gz (5,000 pure social pass-through negatives, zero holdout overlap)
Zero-leak checked against ALL eligible cases/**/*.jsonl(.gz), strictly excluding context/independent/.
"""
import gzip
import json
import os
import random
import re
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
WS = os.path.abspath(os.path.join(ROOT, ".."))
B = os.path.join(WS, "sop-llm-dataset/datasets/common/simulation/batches")
AUTH_R185 = os.path.join(B, "reasoning185/authored")
COH_DIR = os.path.join(B, "smalltalk-coherence186/authored")
ST181_TRAIN = os.path.join(B, "smalltalk181/fit/train.jsonl.gz")
ST181_HOLD = os.path.join(B, "smalltalk181/fit/holdout.jsonl.gz")
CASES_DIR = os.path.join(WS, "nlu-demo/benchmarks/webmeet/cases")
OUT = os.path.join(ROOT, "runs/v47/reason-s8-train.jsonl")

rng = random.Random(731)

def norm(s):
    return re.sub(r"\s+", " ", str(s or "").strip().lower()).rstrip(".!?")

def load_jsonl(p):
    op = gzip.open if p.endswith(".gz") else open
    with op(p, "rt", encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]

def collect_forbidden():
    texts = set()
    def add_rows(rows):
        for r in rows:
            if not isinstance(r, dict): continue
            for k in ("text", "say", "input", "prompt", "message"):
                if isinstance(r.get(k), str): texts.add(norm(r[k]))
            for t in (r.get("turns") or []):
                if isinstance(t, str): texts.add(norm(t))
                elif isinstance(t, dict) and isinstance(t.get("say"), str): texts.add(norm(t["say"]))
    add_rows(load_jsonl(ST181_HOLD))
    for dp, dns, fns in os.walk(CASES_DIR):
        nd = dp.replace("\\", "/")
        if "/context/independent" in nd:
            dns[:] = []; continue
        dns[:] = [d for d in dns if d not in ("sol", "opus") and not (nd.endswith("/context") and d == "independent")]
        for fn in fns:
            if fn.endswith(".jsonl") or fn.endswith(".jsonl.gz"):
                add_rows(load_jsonl(os.path.join(dp, fn)))
    texts.discard("")
    return texts

def fix_verdict_refs(row):
    new_turns = []
    for t in row.get("turns", []):
        rn = t.get("reason")
        if not isinstance(rn, list) or not rn:
            new_turns.append(t); continue
        kb_prefix = sum(1 for c in (t.get("calls") or []) if c.get("type") in ("tool.knowledge-find", "tool.knowledge-get"))
        last_q = None
        fixed = []
        for c in rn:
            if not isinstance(c, dict): continue
            step = kb_prefix + len(fixed) + 1
            if c.get("type") == "tool.reason-query":
                last_q = step; fixed.append(c)
            elif c.get("type") == "tool.reason-render":
                if last_q is None: return None
                args = dict(c.get("args") or {})
                args["verdict"] = f"verdict.{last_q}"
                fixed.append({**c, "args": args})
            else:
                fixed.append(c)
        new_turns.append({**t, "reason": fixed})
    return {**row, "turns": new_turns}

def main():
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    forbidden = collect_forbidden()
    pool = []

    # 1. ALL S8 oracle-verified supplements (23,315 convs)
    s8_supp = load_jsonl(os.path.join(COH_DIR, "coherence-s8-supplements.jsonl"))
    pool.extend(s8_supp)
    print(f"s8-supplements: {len(s8_supp)}")

    # 2. Core smalltalk-coherence186 types A-F (SKIP old v6 type-g since v8 upgrades wt.some / either_or!)
    for fn in sorted(os.listdir(COH_DIR)):
        if not fn.startswith("type-") or not fn.endswith(".jsonl"):
            continue
        if fn.startswith("type-g-"):
            continue
        rows = load_jsonl(os.path.join(COH_DIR, fn))
        if fn.startswith("type-e-"):
            rng.shuffle(rows); rows = rows[:2500]
        elif fn.startswith("type-f-"):
            # Keep non-time_add calc rows (s8-supplements adds time_add with exact v8 calcop.time_add)
            rows = [r for r in rows if not any(
                c.get("type") == "tool.reason-calc" and str(c.get("args", {}).get("op", "")).endswith("time_add")
                for t in r.get("turns", []) for c in (t.get("calls") or [])
            )]
            rng.shuffle(rows); rows = rows[:2500]
        pool.extend(rows)
        print(f"  {fn}: kept {len(rows)}")

    # 3. Core reasoning185/authored (syllogism, cold-knowledge, identity, board-safety, slice2)
    for fn in sorted(os.listdir(AUTH_R185)):
        if not fn.endswith(".jsonl"): continue
        rows = load_jsonl(os.path.join(AUTH_R185, fn))
        # Repeat small core files lightly so syllogism/cold-knowledge/safety stay >=95%
        mult = 2 if fn in ("cold-knowledge.jsonl", "identity-and-anaphora.jsonl", "dialogue-board-safety.jsonl") else 1
        for k in range(mult):
            for r in rows:
                pool.append({**r, "id": f"{r.get('id', fn)}-m{k}"})
        print(f"  r185/{fn}: {len(rows)} x{mult}")

    # 4. Pure social pass-through negatives from smalltalk181/fit/train.jsonl.gz (so hijacks stay <1.5%)
    social = []
    for r in load_jsonl(ST181_TRAIN):
        turns = r.get("turns") or []
        if turns and not any(t.get("facts") or t.get("calls") or t.get("reason") or t.get("sketch") for t in turns):
            social.append(r)
    rng.shuffle(social)
    pool.extend(social[:5000])
    print(f"  smalltalk181 social pass-throughs: {min(5000, len(social))}")

    # Filter leaks (multi-word exact match) & align verdict pointers
    clean = []
    leaks = 0
    bad_v = 0
    for r in pool:
        if any(norm(t.get("say", "")) in forbidden and (len(norm(t.get("say", "")).split()) >= 2 or len(norm(t.get("say", ""))) >= 8) for t in r.get("turns", [])):
            leaks += 1; continue
        fixed = fix_verdict_refs(r)
        if fixed is None:
            bad_v += 1; continue
        clean.append(fixed)

    rng.shuffle(clean)
    with open(OUT, "w", encoding="utf-8") as f:
        for r in clean:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    fams = Counter(r.get("family", "social") for r in clean)
    calc_ops = Counter(
        c.get("args", {}).get("op")
        for r in clean for t in r.get("turns", [])
        for c in (t.get("calls") or []) if c.get("type") == "tool.reason-calc"
    )
    print(f"WROTE {len(clean)} convs to {OUT} (leaks={leaks}, bad_verdict={bad_v})")
    print("Families:", dict(fams.most_common(12)))
    print("Calc ops:", dict(calc_ops))

if __name__ == "__main__":
    main()
