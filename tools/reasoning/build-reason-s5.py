#!/usr/bin/env python3
"""build-reason-s5.py: Balanced, zero-leak Reason-S5 training mixture combining:
- Track B smalltalk-coherence186 (types a, b, c, d, e, g; skips type-f tool.reason-calc
  to stay 100% compatible with smalltalk-v6-knowledge catalog),
- Fixed UTF-8 v42-knowledge (recovering Cuiabá / São Paulo diacritic rows),
- Restored s1+s2 core reasoning skills + 600 find-only unknown-topic KB rows +
  260 "What is {place}?" rows + 5,000 c2-train social pass-through negatives.

Fixes Opus Type A (all 8 visitor fields including age, intervening gaps 0/2/5/10,
and varied talk states including askedQuestion=yes right before frame-lookup).
Zero-leak checked against ALL eligible cases/**/*.jsonl(.gz) including cases/dialogue/,
STRICTLY EXCLUDING cases/context/independent/.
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
COH_DIR = os.path.join(WS, "sop-llm-dataset/datasets/common/simulation/batches/smalltalk-coherence186/authored")
CASES_DIR = os.path.join(WS, "nlu-demo/benchmarks/webmeet/cases")
LABELS_PATH = os.path.join(WS, "sop-llm-dataset/datasets/common/simulation/batches/smalltalk181/labels.json")
S1_TRAIN = os.path.join(ROOT, "runs/v45/reason-s1-train.jsonl")
V42_KB = os.path.join(ROOT, "runs/v45/v42-knowledge.jsonl")
C2_TRAIN = os.path.join(WS, "wireVM-webmeet/runs/v43/talk/c2-train.jsonl")
OUT = os.path.join(ROOT, "runs/v45/reason-s5-train.jsonl")

SEED = 731
rng = random.Random(SEED)

labels_obj = json.load(open(LABELS_PATH, "r", encoding="utf-8"))
VALID_ACTS = {x["value"] if isinstance(x, dict) else x for x in labels_obj["act"]}
VALID_TOPICS = {x["value"] if isinstance(x, dict) else x for x in labels_obj["topic"]}
VALID_TONES = {x["value"] if isinstance(x, dict) else x for x in labels_obj["tone"]}
VALID_MOVES = {x["value"] if isinstance(x, dict) else x for x in labels_obj["move"]}
VALID_FIELDS = {x["value"] if isinstance(x, dict) else x for x in labels_obj["field"]}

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

def fix_reason_verdict_refs(row):
    """Align tool.reason-render verdict.N pointers to the exact 1-based step index of tool.reason-query."""
    new_turns = []
    for t in row.get("turns", []):
        rn = t.get("reason")
        if not isinstance(rn, list) or not rn:
            new_turns.append(t)
            continue
        kb_prefix = sum(1 for c in (t.get("calls") or []) if c.get("type") in ("tool.knowledge-find", "tool.knowledge-get"))
        last_q_step = None
        fixed_rn = []
        drop_row = False
        for c in rn:
            if not isinstance(c, dict):
                continue
            step = kb_prefix + len(fixed_rn) + 1
            if c.get("type") == "tool.reason-query":
                last_q_step = step
                fixed_rn.append(c)
            elif c.get("type") == "tool.reason-render":
                if last_q_step is None:
                    drop_row = True
                    break
                args = dict(c.get("args") or {})
                args["verdict"] = f"verdict.{last_q_step}"
                fixed_rn.append({**c, "args": args})
            else:
                fixed_rn.append(c)
        if drop_row:
            return None
        new_turns.append({**t, "reason": fixed_rn})
    return {**row, "turns": new_turns}

def normalize_turn_labels(t):
    t = dict(t)
    if t.get("act") not in VALID_ACTS:
        t["act"] = "plain"
    if t.get("topic") not in VALID_TOPICS:
        t["topic"] = "other"
    if t.get("tone") not in VALID_TONES:
        t["tone"] = "neutral"
    if t.get("move") not in VALID_MOVES:
        t["move"] = "none"
    if t.get("move") == "ask" and t.get("field") not in VALID_FIELDS:
        t["move"] = "none"
        t["field"] = None
    return t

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
            len(t.get("reason") or []),
            (t.get("talk") if isinstance(t.get("talk"), int) else 0),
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

def build_age_lookup_rows(case_texts, count=140):
    """Ensure all 8 visitor fields including field.age have frame-lookup coverage across varied talk states."""
    ages = ["22", "27", "31", "34", "39", "42", "46", "51", "55", "63"]
    tells = ["I am {A} years old.", "I turned {A} last month.", "My age is {A}.", "I'm {A}."]
    asks = [
        "How old did I say I am?",
        "Do you remember my age?",
        "What is my age again?",
        "How old am I?",
        "Remind me what age I told you.",
        "Can you recall how old I am?",
        "Tell me my age from earlier.",
    ]
    rows = []
    for i in range(count):
        age = ages[i % len(ages)]
        tell = tells[i % len(tells)].format(A=age)
        ask = asks[i % len(asks)]
        if norm(tell) in case_texts or norm(ask) in case_texts:
            continue
        k0 = empty_known()
        k1 = empty_known()
        k1["age"] = age
        # Half have askedQuestion=yes context right before lookup!
        ask_prev = (i % 2 == 1)
        t0 = {
            "say": tell, "drawn": "nothing", "known": k0, "talk": i % 6,
            "facts": [["age", age]], "traits": [], "sketch": None,
            "act": "plain", "topic": "other", "tone": "neutral",
            "move": "ask" if ask_prev else "none",
            "field": "work" if ask_prev else None,
            "kind": "none", "about": None,
        }
        t1 = {
            "say": ask, "drawn": "nothing", "known": k1, "talk": (i + 1) % 8,
            "facts": [], "traits": [], "sketch": None,
            "calls": [{"type": "tool.frame-lookup", "args": {"subject": "party.user", "field": "field.age"}}],
            "act": "plain", "topic": "other", "tone": "neutral",
            "move": "none", "field": None, "kind": "none", "about": None,
        }
        rows.append({"id": f"s5-age-lookup-{i}", "family": "type-a-age", "turns": [t0, t1]})
    return rows

def build_unknown_kb_rows(case_texts, count=600):
    topics = [
        ("quantum entanglement", "knowledge.general"), ("medieval siege", "knowledge.general"),
        ("baroque music", "knowledge.art"), ("roman aqueduct", "knowledge.design"),
        ("plate tectonics", "knowledge.general"), ("black hole", "knowledge.general"),
        ("sourdough starter", "knowledge.general"), ("origami crane", "knowledge.art"),
        ("solar eclipse", "knowledge.general"), ("renaissance painting", "knowledge.art"),
        ("fibonacci sequence", "knowledge.geometry"), ("steam locomotive", "knowledge.design"),
        ("coral reef", "knowledge.general"), ("gothic cathedral", "knowledge.design"),
        ("turing machine", "knowledge.general"), ("aurora borealis", "knowledge.general"),
        ("ancient egypt", "knowledge.places"), ("greek tragedy", "knowledge.art"),
        ("silk road", "knowledge.places"), ("deep ocean", "knowledge.places"),
        ("industrial revolution", "knowledge.general"), ("impressionist style", "knowledge.art"),
        ("bronze sculpture", "knowledge.art"), ("compass needle", "knowledge.design"),
        ("printing press", "knowledge.design"), ("wind turbine", "knowledge.design"),
        ("meteor shower", "knowledge.general"), ("volcanic ash", "knowledge.general"),
        ("arctic tundra", "knowledge.places"), ("desert oasis", "knowledge.places"),
        ("mountain glacier", "knowledge.places"), ("jazz trumpet", "knowledge.art"),
        ("pottery glaze", "knowledge.art"), ("stonehenge ring", "knowledge.places"),
        ("viking longship", "knowledge.design"), ("lighthouse beam", "knowledge.design"),
        ("celestial sphere", "knowledge.geometry"), ("prime theorem", "knowledge.geometry"),
        ("marble quarry", "knowledge.places"), ("timber bridge", "knowledge.design"),
        ("lunar crater", "knowledge.general"), ("fossil shell", "knowledge.general"),
        ("canyon wall", "knowledge.places"), ("harbor crane", "knowledge.design"),
        ("fresco mural", "knowledge.art"), ("violin bow", "knowledge.art"),
        ("monsoon wind", "knowledge.general"), ("quartz crystal", "knowledge.general"),
        ("alpine ridge", "knowledge.places"), ("bamboo flute", "knowledge.art"),
        ("chess opening", "knowledge.general"), ("clockwork gear", "knowledge.design"),
        ("spiral galaxy", "knowledge.general"), ("tidal basin", "knowledge.places"),
        ("mosaic tile", "knowledge.art"), ("ceramic kiln", "knowledge.design"),
        ("solar flare", "knowledge.general"), ("polar ice", "knowledge.places"),
        ("copper wire", "knowledge.design"), ("amber resin", "knowledge.general"),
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
        "Give me a quick overview of {X}.",
        "Any details on {X}?",
    ]
    cands = []
    for x, src in topics:
        for tmpl in templates:
            say = tmpl.format(X=x)
            if norm(say) in case_texts:
                continue
            cands.append((say, x, src))
    rng.shuffle(cands)
    return [{
        "id": f"s5-kb-unk-{idx}",
        "family": "knowledge-unknown",
        "turns": [{
            "say": say, "drawn": "nothing", "known": empty_known(),
            "talk": 0, "facts": [], "traits": [], "sketch": None,
            "calls": [{"type": "tool.knowledge-find", "args": {"query": x, "source": src}}],
            "act": "plain", "topic": "other", "tone": "neutral",
            "move": "none", "field": None, "kind": "none", "about": None,
        }]
    } for idx, (say, x, src) in enumerate(cands[:count])]

def build_what_is_place_rows(case_texts, count=260):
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
        "What is {X}?", "What exactly is {X}?", "Wait, what is {X}?",
        "Can you tell me what {X} is?", "Tell me about {X}.",
        "Wait what is {X}?", "So what is {X}?", "What is {X} anyway?",
        "Actually, what is {X}?", "And what is {X}?",
    ]
    cands = []
    for x, src, field, direc in places:
        for tmpl in tmpls:
            say = tmpl.format(X=x)
            if norm(say) in case_texts:
                continue
            cands.append((say, x, src, field, direc))
    rng.shuffle(cands)
    return [{
        "id": f"s5-kb-place-{idx}",
        "family": "knowledge-place-def",
        "turns": [{
            "say": say, "drawn": "nothing", "known": empty_known(),
            "talk": 0, "facts": [], "traits": [], "sketch": None,
            "calls": [
                {"type": "tool.knowledge-find", "args": {"query": x, "source": src}},
                {"type": "tool.knowledge-get", "args": {"batch": "batch.t1", "field": field, "direction": direc}},
            ],
            "act": "plain", "topic": "place", "tone": "neutral",
            "move": "none", "field": None, "kind": "none", "about": None,
        }]
    } for idx, (say, x, src, field, direc) in enumerate(cands[:count])]

def main():
    case_texts = collect_case_texts()
    print(f"Collected {len(case_texts)} normalized case texts (incl. cases/dialogue/, excl. context/independent/).")

    # Sanity-check fixed UTF-8 decoding in v42-knowledge.jsonl
    vk = load_jsonl(V42_KB)
    mojibake = sum(1 for r in vk if "Ã" in json.dumps(r, ensure_ascii=False))
    print(f"v42-knowledge loaded: {len(vk)} rows, mojibake 'Ã' rows: {mojibake}")

    stats = Counter()
    seen_sigs = set()
    out_rows = []
    leaks = 0
    skipped_calc = 0

    def add_row(row, bucket):
        nonlocal leaks
        if is_leaked(row, case_texts):
            leaks += 1
            return False
        fixed = fix_reason_verdict_refs(row)
        if fixed is None:
            stats[f"dropped_no_query:{bucket}"] += 1
            return False
        row = fixed
        sig = turn_sig(row)
        if sig in seen_sigs:
            return False
        seen_sigs.add(sig)
        row = dict(row)
        row["turns"] = [normalize_turn_labels(t) for t in row.get("turns", [])]
        out_rows.append(row)
        stats[bucket] += 1
        return True

    # 1) Track B smalltalk-coherence186 (types a, b, c, d, e, g; skip type-f tool.reason-calc for v6 menu compat)
    coh_files = [
        ("type-a-visitor-memory.jsonl", "coh:a"),
        ("type-b-followon-register.jsonl", "coh:b"),
        ("type-c-unanswerable.jsonl", "coh:c"),
        ("type-d-deductive-chains.jsonl", "coh:d"),
        ("type-e-property-contrast.jsonl", "coh:e"),
        ("type-g-quantifier-contrast.jsonl", "coh:g"),
    ]
    for fn, bucket in coh_files:
        rows = load_jsonl(os.path.join(COH_DIR, fn))
        for i, r in enumerate(rows):
            if any(c.get("type") == "tool.reason-calc" for t in r.get("turns", []) for c in (t.get("calls") or [])):
                skipped_calc += 1
                continue
            # Diversify talk state on type-a turn before final lookup (including askedQuestion=yes!)
            if bucket == "coh:a" and len(r.get("turns", [])) >= 2:
                turns = [dict(t) for t in r["turns"]]
                if i % 2 == 1 and not turns[-2].get("calls"):
                    turns[-2]["move"] = "ask"
                    turns[-2]["field"] = ["work", "hobby", "city", "likes"][i % 4]
                turns[-1]["talk"] = (i * 3) % 10
                r = {**r, "turns": turns}
            add_row(r, bucket)
    skipped_calc += len(load_jsonl(os.path.join(COH_DIR, "type-f-calc-time-compare.jsonl")))

    # Add explicit field.age coverage across varied talk states!
    for r in build_age_lookup_rows(case_texts, count=140):
        add_row(r, "s5:age-lookup")

    # 2) Balanced s2 core skills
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

    # 3) Restored unique s1 rows
    s1_rows = load_jsonl(S1_TRAIN)
    rng.shuffle(s1_rows)
    s1_caps = {"cold-knowledge": 1826, "dialogue-board-safety": 1246, "syllogism-deductive": 1300}
    s1_kept = Counter()
    for r in s1_rows:
        fam = r.get("family")
        if fam in s1_caps and s1_kept[fam] < s1_caps[fam]:
            if add_row(r, f"s1:{fam}"):
                s1_kept[fam] += 1

    # 4) Stratified UTF-8-fixed v42-knowledge (~3,800 balanced across ALL 12 kinds, incl. diacritics!)
    by_kind = defaultdict(list)
    for r in vk:
        by_kind[kb_kind(r)].append(r)
    for k, lst in sorted(by_kind.items()):
        rng.shuffle(lst)
        # Prioritize diacritic rows inside each bucket so Cuiabá / São Paulo are always included!
        lst.sort(key=lambda r: 0 if any(ord(ch) > 127 for ch in json.dumps(r, ensure_ascii=False)) else 1)
        cap = 500 if k in ("kb.sound:direction.value", "kb.eats:direction.in", "kb.habitat:direction.in", "kb.next:direction.out") else 320
        kept = 0
        for r in lst:
            if kept >= cap:
                break
            if add_row(r, f"v42:{k}"):
                kept += 1

    # 5) 600 find-only unknown KB rows + 260 "What is {place}?" rows
    for r in build_unknown_kb_rows(case_texts, count=600):
        add_row(r, "s5:kb-unknown")
    for r in build_what_is_place_rows(case_texts, count=260):
        add_row(r, "s5:kb-place-def")

    # 6) 5,000 pure social pass-through negatives from c2-train.jsonl
    c2 = load_jsonl(C2_TRAIN)
    pure_social = [r for r in c2 if all(not t.get("sketch") and not t.get("facts") for t in r.get("turns", []))]
    rng.shuffle(pure_social)
    neg_kept = 0
    for r in pure_social:
        if neg_kept >= 5000:
            break
        if add_row(r, "c2:social-neg"):
            neg_kept += 1

    rng.shuffle(out_rows)
    with open(OUT, "w", encoding="utf-8") as f:
        for r in out_rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")

    print(f"Wrote {len(out_rows)} convs to {OUT} (leaks skipped={leaks}, calc skipped={skipped_calc})")
    top = Counter()
    for k, v in stats.items():
        top[k.split(":")[0]] += v
    print("By source:", dict(top.most_common()))
    for k, v in sorted(stats.items()):
        print(f"  {k}: {v}")

if __name__ == "__main__":
    main()
