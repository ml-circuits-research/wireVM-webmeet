#!/usr/bin/env python3
"""build-reason-s4.py: Balanced, leak-checked Reason-S4 training mixture.

Fixes the 3 root causes found in reason-s3-pass6 diagnostics:
1. v42-knowledge was 41.8% (11,334 rows), starving cold-knowledge (3.6%),
   dialogue-board-safety (3.5%), syllogism-deductive (19.2%), and c2 social
   negatives (5.5%). Reason-S4 stratifies v42-knowledge across all 12 kinds
   (~3,700 rows = ~13%) and restores full s1+s2 coverage of every reasoning skill.
2. Adds 7,000 pure social pass-through negatives from c2-train.jsonl (~24% of train)
   so reasoning learns to pass (tool.dialog-say -> smallTalk) on casual chat.
3. Adds clean find-only unknown-topic examples (tool.knowledge-find with no get)
   and clean "What is {city}?" / anaphora examples using real tool.knowledge-find
   + tool.knowledge-get (never tool.reason-kb), all zero-leak checked against
   nlu-demo/benchmarks/webmeet/cases/**/*.jsonl(.gz) STRICTLY EXCLUDING
   cases/context/independent/.
"""
import gzip
import json
import os
import random
import re
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
WS = os.path.abspath(os.path.join(ROOT, ".."))
AUTH_DIR = os.path.join(WS, "sop-llm-dataset/datasets/common/simulation/batches/reasoning185/authored")
CASES_DIR = os.path.join(WS, "nlu-demo/benchmarks/webmeet/cases")
S1_TRAIN = os.path.join(ROOT, "runs/v45/reason-s1-train.jsonl")
V42_KB = os.path.join(ROOT, "runs/v45/v42-knowledge.jsonl")
C2_TRAIN = os.path.join(WS, "wireVM-webmeet/runs/v43/talk/c2-train.jsonl")
OUT = os.path.join(ROOT, "runs/v45/reason-s4-train.jsonl")

SEED = 731
rng = random.Random(SEED)

def norm(s):
    return re.sub(r"\s+", " ", str(s or "").strip().lower()).rstrip(".!?")

def load_jsonl(path):
    with open(path, "r", encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]

def collect_case_texts():
    """Collect normalized texts from ALL cases/**/*.jsonl(.gz), STRICTLY excluding context/independent/."""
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

def turn_sig(row):
    return json.dumps([
        (
            norm(t.get("say", "")),
            (t.get("known") or {}).get("name"),
            (t.get("assistantKnown") or {}).get("name"),
            bool(t.get("knowledgeFocus")),
            bool(t.get("mentionsBoardNode")),
            t.get("scene") is not None and len((t.get("scene") or {}).get("objects") or []) > 0,
            [(c.get("type"), c.get("args")) for c in (t.get("calls") or [])],
        )
        for t in row.get("turns", [])
    ])

def is_leaked(row, case_texts):
    for t in row.get("turns", []):
        s = norm(t.get("say", ""))
        if s and s in case_texts:
            return True
    return False

def kb_kind(row):
    cs = row["turns"][0].get("calls", [])
    gets = [c.get("args", {}).get("field", "?") + ":" + c.get("args", {}).get("direction", "?")
            for c in cs if c.get("type") == "tool.knowledge-get"]
    if not gets:
        return "find-only"
    if len(gets) > 1:
        return f"multi-get-{len(gets)}"
    return gets[0]

def empty_known():
    return {k: None for k in ("name", "age", "city", "work", "hobby", "likes", "feeling", "goal")}

def build_unknown_kb_rows(case_texts, count=280):
    topics = [
        ("quantum entanglement", "knowledge.general"),
        ("medieval siege", "knowledge.general"),
        ("baroque music", "knowledge.art"),
        ("roman aqueduct", "knowledge.design"),
        ("plate tectonics", "knowledge.general"),
        ("black hole", "knowledge.general"),
        ("sourdough starter", "knowledge.general"),
        ("origami crane", "knowledge.art"),
        ("solar eclipse", "knowledge.general"),
        ("renaissance painting", "knowledge.art"),
        ("fibonacci sequence", "knowledge.geometry"),
        ("steam locomotive", "knowledge.design"),
        ("coral reef", "knowledge.general"),
        ("gothic cathedral", "knowledge.design"),
        ("turing machine", "knowledge.general"),
        ("aurora borealis", "knowledge.general"),
        ("ancient egypt", "knowledge.places"),
        ("greek tragedy", "knowledge.art"),
        ("silk road", "knowledge.places"),
        ("deep ocean", "knowledge.places"),
        ("industrial revolution", "knowledge.general"),
        ("impressionist style", "knowledge.art"),
        ("bronze sculpture", "knowledge.art"),
        ("compass needle", "knowledge.design"),
        ("printing press", "knowledge.design"),
        ("wind turbine", "knowledge.design"),
        ("meteor shower", "knowledge.general"),
        ("volcanic ash", "knowledge.general"),
        ("arctic tundra", "knowledge.places"),
        ("desert oasis", "knowledge.places"),
        ("mountain glacier", "knowledge.places"),
        ("jazz trumpet", "knowledge.art"),
        ("pottery glaze", "knowledge.art"),
        ("stonehenge ring", "knowledge.places"),
        ("viking longship", "knowledge.design"),
        ("lighthouse beam", "knowledge.design"),
        ("celestial sphere", "knowledge.geometry"),
        ("prime theorem", "knowledge.geometry"),
        ("marble quarry", "knowledge.places"),
        ("timber bridge", "knowledge.design"),
    ]
    templates = [
        "Tell me about {X}.",
        "What do you know about {X}?",
        "Could you share some facts on {X}?",
        "Explain {X} briefly.",
        "Describe {X} for me.",
        "What is {X}?",
        "Can you summarize {X}?",
        "Do you have any notes on {X}?",
        "Fill me in on {X}.",
        "I want to learn about {X}.",
    ]
    rows = []
    idx = 0
    candidates = []
    for x, src in topics:
        for tmpl in templates:
            say = tmpl.format(X=x)
            if norm(say) in case_texts:
                continue
            candidates.append((say, x, src))
    rng.shuffle(candidates)
    for say, x, src in candidates[:count]:
        rows.append({
            "id": f"s4-kb-unk-{idx}",
            "family": "knowledge-unknown",
            "turns": [{
                "say": say,
                "drawn": "nothing",
                "known": empty_known(),
                "talk": 0,
                "facts": [],
                "traits": [],
                "sketch": None,
                "calls": [{"type": "tool.knowledge-find", "args": {"query": x, "source": src}}],
                "act": "plain",
                "topic": "other",
                "tone": "neutral",
                "move": "none",
                "field": None,
                "kind": "none",
                "about": None,
            }]
        })
        idx += 1
    return rows

def build_what_is_place_rows(case_texts, count=260):
    # Real knowledge.places cities/countries verified in natural-earth (avoiding heldout verbatim prompts).
    places = [
        ("Vienna", "knowledge.places", "kb.country", "direction.out"),
        ("Prague", "knowledge.places", "kb.country", "direction.out"),
        ("Warsaw", "knowledge.places", "kb.country", "direction.out"),
        ("Athens", "knowledge.places", "kb.country", "direction.out"),
        ("Dublin", "knowledge.places", "kb.country", "direction.out"),
        ("Oslo", "knowledge.places", "kb.country", "direction.out"),
        ("Stockholm", "knowledge.places", "kb.country", "direction.out"),
        ("Helsinki", "knowledge.places", "kb.country", "direction.out"),
        ("Brussels", "knowledge.places", "kb.country", "direction.out"),
        ("Amsterdam", "knowledge.places", "kb.country", "direction.out"),
        ("Budapest", "knowledge.places", "kb.country", "direction.out"),
        ("Bucharest", "knowledge.places", "kb.country", "direction.out"),
        ("London", "knowledge.places", "kb.country", "direction.out"),
        ("Cairo", "knowledge.places", "kb.country", "direction.out"),
        ("Ottawa", "knowledge.places", "kb.country", "direction.out"),
        ("Canberra", "knowledge.places", "kb.country", "direction.out"),
        ("Brasilia", "knowledge.places", "kb.country", "direction.out"),
        ("Seoul", "knowledge.places", "kb.country", "direction.out"),
        ("Bangkok", "knowledge.places", "kb.country", "direction.out"),
        ("Nairobi", "knowledge.places", "kb.country", "direction.out"),
        ("Brazil", "knowledge.places", "kb.capital", "direction.out"),
        ("Canada", "knowledge.places", "kb.capital", "direction.out"),
        ("Egypt", "knowledge.places", "kb.capital", "direction.out"),
        ("Greece", "knowledge.places", "kb.capital", "direction.out"),
        ("Norway", "knowledge.places", "kb.capital", "direction.out"),
        ("Sweden", "knowledge.places", "kb.capital", "direction.out"),
        ("Poland", "knowledge.places", "kb.capital", "direction.out"),
        ("Austria", "knowledge.places", "kb.capital", "direction.out"),
    ]
    tmpls = [
        "What is {X}?",
        "What exactly is {X}?",
        "Wait, what is {X}?",
        "Can you tell me what {X} is?",
        "Tell me about {X}.",
        "Wait what is {X}?",
        "So what is {X}?",
        "What is {X} anyway?",
        "Actually, what is {X}?",
        "And what is {X}?",
    ]
    cands = []
    for x, src, field, direc in places:
        for tmpl in tmpls:
            say = tmpl.format(X=x)
            if norm(say) in case_texts:
                continue
            cands.append((say, x, src, field, direc))
    rng.shuffle(cands)
    rows = []
    for idx, (say, x, src, field, direc) in enumerate(cands[:count]):
        rows.append({
            "id": f"s4-kb-place-{idx}",
            "family": "knowledge-place-def",
            "turns": [{
                "say": say,
                "drawn": "nothing",
                "known": empty_known(),
                "talk": 0,
                "facts": [],
                "traits": [],
                "sketch": None,
                "calls": [
                    {"type": "tool.knowledge-find", "args": {"query": x, "source": src}},
                    {"type": "tool.knowledge-get", "args": {"batch": "batch.t1", "field": field, "direction": direc}},
                ],
                "act": "plain",
                "topic": "place",
                "tone": "neutral",
                "move": "none",
                "field": None,
                "kind": "none",
                "about": None,
            }]
        })
    return rows

def main():
    case_texts = collect_case_texts()
    print(f"Collected {len(case_texts)} normalized case texts (excluding context/independent/).")

    stats = Counter()
    seen_sigs = set()
    out_rows = []
    leaks = 0

    def add_row(row, bucket):
        nonlocal leaks
        if is_leaked(row, case_texts):
            leaks += 1
            return False
        sig = turn_sig(row)
        if sig in seen_sigs:
            return False
        seen_sigs.add(sig)
        out_rows.append(row)
        stats[bucket] += 1
        return True

    # 1) Full s2 core reasoning skills
    for fn, cap in [
        ("syllogism-deductive", None),
        ("cold-knowledge", None),
        ("identity-and-anaphora", None),
        ("dialogue-board-safety", None),
        ("slice2-solver-skills", 2000),
    ]:
        rows = load_jsonl(os.path.join(AUTH_DIR, f"{fn}.jsonl"))
        rng.shuffle(rows)
        kept = 0
        for r in rows:
            if cap is not None and kept >= cap:
                break
            if add_row(r, f"s2:{fn}"):
                kept += 1

    # 2) Restore unique s1 rows for cold-knowledge, dialogue-board-safety, and extra syllogism-deductive
    s1_rows = load_jsonl(S1_TRAIN)
    rng.shuffle(s1_rows)
    s1_caps = {"cold-knowledge": 1800, "dialogue-board-safety": 1200, "syllogism-deductive": 1000}
    s1_kept = Counter()
    for r in s1_rows:
        fam = r.get("family")
        if fam in s1_caps and s1_kept[fam] < s1_caps[fam]:
            if add_row(r, f"s1:{fam}"):
                s1_kept[fam] += 1

    # 3) Stratified v42-knowledge (~3,700 balanced across ALL 12 kinds — NO flooding!)
    vk = load_jsonl(V42_KB)
    by_kind = defaultdict(list)
    for r in vk:
        by_kind[kb_kind(r)].append(r)
    for k, lst in sorted(by_kind.items()):
        rng.shuffle(lst)
        # Keep ALL rare kinds (sound=461, eats:in=66, habitat:in=45, next=36); cap common kinds at 320
        cap = 500 if k in ("kb.sound:direction.value", "kb.eats:direction.in", "kb.habitat:direction.in", "kb.next:direction.out") else 320
        kept = 0
        for r in lst:
            if kept >= cap:
                break
            if add_row(r, f"v42:{k}"):
                kept += 1

    # 4) Clean find-only unknown-topic rows & "What is {place}?" rows (real tool.knowledge-find/get!)
    for r in build_unknown_kb_rows(case_texts, count=280):
        add_row(r, "s4:kb-unknown")
    for r in build_what_is_place_rows(case_texts, count=260):
        add_row(r, "s4:kb-place-def")

    # 5) 7,000 pure social pass-through negatives from c2-train.jsonl (~25% of train!)
    c2 = load_jsonl(C2_TRAIN)
    pure_social = [r for r in c2 if all(not t.get("sketch") and not t.get("facts") for t in r.get("turns", []))]
    rng.shuffle(pure_social)
    neg_kept = 0
    for r in pure_social:
        if neg_kept >= 7000:
            break
        if add_row(r, "c2:social-neg"):
            neg_kept += 1

    rng.shuffle(out_rows)
    with open(OUT, "w", encoding="utf-8") as f:
        for r in out_rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    print(f"Wrote {len(out_rows)} convs to {OUT} (leaks skipped={leaks})")
    top = Counter()
    for k, v in stats.items():
        prefix = k.split(":")[0]
        top[prefix] += v
    print("By source:", dict(top.most_common()))
    for k, v in sorted(stats.items()):
        print(f"  {k}: {v}")

if __name__ == "__main__":
    main()
