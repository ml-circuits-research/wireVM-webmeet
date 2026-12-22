"""Audit existing wireVSS decisions on visible development boards, offline.

No model, inference, syntax analysis, world replay or modified grader. The only
ground truth for completed tasks is the saved result of the original scorer.
"""
from collections import Counter, defaultdict
from hashlib import sha256
from itertools import product
from pathlib import Path
import gzip
import json

ROOT = Path(__file__).resolve().parents[3]
LOGS = ROOT / "tests/lineage/simulation"
SAVED = LOGS / "lookup41"
OUT = LOGS / "chains84"
DEMO = ROOT.parent / "nlu-demo/benchmarks/webmeet"
STAGES = ("base77", "reading77", "order74")
PANELS = ("transfer", "properties", "arrow", "size")
WEIGHTS = (
    "10cd7d0a07d752dde63abe18b0d0955411e6a68c545ea3df532046465fab8868",
    "cf7f2934133d4f9d4e63af6d9e9ad7423f0a24d86a0d4f1b134968140ad3a403",
    "8220e1b6ab3a43d53ee602a001b4609b36d30a99a1806f6cdaef1dc7b6671048",
)
# In STAGES order. Digests are over the uncompressed archived logs.
FROZEN = {
    "transfer": (
        "fd64ffb402fec12ba637530938956a2a4a38d5eadd623c4be334ccdb28234e66",
        "9af87aa2279736a99f901de438400d8b6e39a0db7b88995e67ad66decc2c9a3d",
        "031b1899cf5091be7cb48e65cff40d2bf7dc7d0dde7eea719d6a7bbed8af2ed0"),
    "properties": (
        "ad235d8d406947a8d9c8613bcef731fb21501fdf73307f6ffe3ef951de6c3583",
        "9cb0c06c434d69ce3235a36504b2398f2574400f07c543b8229f47d0fa3fecec",
        "7329e52a70aebf95965afbafc256b8efee80e1204531045fe3d5cad1947b40f2"),
    "arrow": (
        "663e1375fbb2739f00cb578feff0df8c0060e49e113596d6a61404b3932203d7",
        "46c7cc042e5c900ed632a69d64c81795ed6dfd3c423fdcf94135fc2ec0a07d73",
        "5ebb103cf57bd1c7e33993fe9069b4408afa7933caf1d071e45fade04d853b9d"),
    "size": (
        "81591e9e967aa966cbd913b750d92fbd5b42921f600b5da319aa83d307ab28a0",
        "259cfef8fd7eb00f4dbd8f2ee60aaab3a42fdc091381ee1e868da691e1bd26e7",
        "d0d193528beb7946204d535c9603c7d3566a0473c03dfd3df899d1cff3fe67c6"),
}


def digest(data):
    return sha256(data).hexdigest()


def relative(path):
    return str(path.relative_to(ROOT.parent))


def source(panel, stage, manifest):
    transfer = panel == "transfer"
    fixture = (SAVED / "transfer.jsonl" if transfer else
               DEMO / f"cases/context/parameters79/{panel}.jsonl")
    stem = (SAVED / f"wireVSS-{stage}-transfer" if transfer else
            DEMO / f"results/context/parameters79/{stage}/off/{panel}")
    meta_path = stem.with_suffix(".json")
    log_path = stem.with_suffix(".jsonl.gz")
    data, raw = fixture.read_bytes(), gzip.decompress(log_path.read_bytes())
    meta = json.loads(meta_path.read_bytes())
    i = STAGES.index(stage)
    assert digest(raw) == meta["raw"] == FROZEN[panel][i]
    assert digest(data) == meta["fixtures"]
    assert meta["mode"] == "wireVSS" and meta["stage"] == stage
    assert meta["suite"] == panel and meta["weights"] == WEIGHTS[i]
    cases, rows = [list(map(json.loads, b.splitlines())) for b in (data, raw)]
    assert len(cases) == len(rows) == len({r["id"] for r in cases})
    assert [r["id"] for r in rows] == [r["id"] for r in cases]
    if transfer:
        assert len(cases) == 144 and meta["acknowledgement"]
        assert len({c["parent"] for c in cases}) == 48
        outcomes = [r["base"] for r in rows]
        assert sum(r["flags"]["pass"] for r in outcomes) == meta["totals"]["base"]["pass"]
        assert sum(sum(r["steps"]) for r in outcomes) == meta["totals"]["base"]["succeeded"]
    else:
        assert meta["setting"] == "off" and meta["invoked"] == len(rows) == 100
        assert sum(r["result"]["exact"] for r in rows) == meta["exact"]
        assert sum(sum(r["result"]["hits"]) for r in rows) == meta["succeeded"]
        outcomes = rows
    manifest.append(dict(stage=stage, panel=panel, weights=meta["weights"],
                         reader=meta.get("readerHash", meta.get("readerId")),
                         script=meta["script"], options=meta.get("options"),
                         fixture=relative(fixture), fixtureSHA=digest(data),
                         raw=relative(log_path), uncompressedSHA=digest(raw),
                         metadata=relative(meta_path), metadataSHA=digest(meta_path.read_bytes())))
    return zip(cases, outcomes)


# Align only recorded typed operations. A property is an argument of draw-set.
PROPERTIES = {"colour", "shape", "size", "background"}
NON_EDITS = {"find", "ask", "select", "inspect", "count"}
EDIT_TYPES = {"set", "rename", "arrow", "scale", "dimensions", "stretch",
              "copy", "delete", "swap", "bar", "move", "node"}


def desired(g):
    action = g["action"]
    addresses = [f"obj{g[k]+1}" for k in ("target", "to") if k in g]
    value = [str(g[k]) for k in ("value", "width", "height") if k in g]
    return dict(tool="set" if action in PROPERTIES else action, action=action,
                nodes=addresses, value=value)


def recorded(r):
    edits = []
    for j, c in enumerate(r["calls"]):
        if not c["type"].startswith("tool.draw-"):
            continue
        tool = c["type"].removeprefix("tool.draw-")
        if tool in NON_EDITS:
            continue
        assert tool in EDIT_TYPES, tool
        args = c["args"]
        hint = r["hints"][j] if "hints" in r else args
        action = args["property"].removeprefix("p.") if tool == "set" else tool
        nodes = [args[k] for k in ("target", "from", "to") if k in args]
        value = [str(hint[k]).removeprefix("literal.").removeprefix("p.")
                 for k in ("value", "name", "direction", "width", "height") if k in hint]
        edits.append(dict(tool=tool, action=action, nodes=nodes, value=value,
                          call=j + 1, status=r["receipts"][j]["status"] if "receipts" in r else None))
    return edits


def mismatch(g, e):
    if not e:
        return "missing"
    if g["action"] != e["action"]:
        return "wrong_property"
    nodes, values = g["nodes"] == e["nodes"], g["value"] == e["value"]
    if g["action"] == "arrow" and not nodes:
        if g["nodes"] == e["nodes"][::-1]:
            return "reversed"
        if len(set(e["nodes"])) == 1:
            return "collapsed"
        return "wrong_endpoints"
    if nodes and values:
        return "exact_call"
    return "wrong_value" if nodes else "wrong_target" if values else "wrong_target_and_value"


def assign(gs, es, preference="position"):
    # Exhaustive one-to-one attribution, never counting a repeated emission as
    # evidence for two distinct goals. Avoid greedy matches stealing later hits.
    options = [[j for j, e in enumerate(es) if e["tool"] == g["tool"]] + [None] for g in gs]

    def key(pairs):
        same = [(i, j) for i, j in pairs if gs[i]["action"] == es[j]["action"]]
        exact = sum(mismatch(gs[i], es[j]) == "exact_call" for i, j in same)
        proximity = -sum(abs(i - j) for i, j in pairs)
        target = sum(gs[i]["nodes"] == es[j]["nodes"] for i, j in same)
        value = sum(gs[i]["value"] == es[j]["value"] for i, j in same)
        ties = {"position": (proximity, target, value), "target": (target, value, proximity),
                "value": (value, target, proximity)}
        return exact, len(same), len(pairs), ties[preference]

    winner = best = None
    for choice in product(*options):
        pairs = [(i, j) for i, j in enumerate(choice) if j is not None]
        if len({j for i, j in pairs}) != len(pairs):
            continue
        score = key(pairs)
        if best is None or score > best:
            best, winner = score, choice
    # Tool and property shortfalls do not depend on the tie-breaking policy.
    for name, k in (("tool", 2), ("action", 1)):
        expected, actual = [Counter(item[name] for item in values) for values in (gs, es)]
        assert best[k] == sum((expected & actual).values())
    return winner


def board_diff(case, r):
    """Non-requested state deltas for transfer's colour and arrow boards only."""
    state = r["after"]
    actual = {o["id"]: o for o in state["objects"] if o["kind"] == "node"}
    expected = {f"obj{i+1}": {**o, "size": "medium", "width": 0, "height": 0,
                              "background": "", "font": 0, "style": "solid"}
                for i, o in enumerate(case["objects"])}
    colours, arrows = {}, Counter()
    for g in case["goals"]:
        if g["action"] == "colour":
            colours[f"obj{g['target']+1}"] = g["value"]
        if g["action"] == "arrow":
            arrows[f"obj{g['target']+1}>obj{g['to']+1}"] += 1
    received = Counter(f"{o['start']}>{o['end']}" for o in state["objects"] if o["kind"] == "edge")
    extra, wrong = sorted(set(expected) ^ set(actual)), []
    extra.extend((received - arrows).elements())
    for node in expected:
        if node not in actual:
            continue
        for prop, value in expected[node].items():
            if actual[node][prop] == value:
                continue
            if node in colours and prop == "colour":
                if actual[node][prop] != colours[node]:
                    wrong.append(node + "." + prop)
            else:
                extra.append(node + "." + prop)
    if state["bars"]:
        extra.append("bars")
    if state["layout"] != dict(order=list(expected), manual=True, axis="row"):
        extra.append("layout")
    return extra, wrong


def audit(panel, stage, case, r):
    transfer = panel == "transfer"
    goals = case["goals"]
    control = not goals or goals[0]["action"] in ("remark", "inspect")
    gs = [] if control else [desired(g) for g in goals]
    es = recorded(r)
    if transfer:
        extra, wrong = board_diff(case, r)
        ok, hits = r["flags"]["pass"], r["steps"]
        changed, asked, refused = r["flags"]["changed"], bool(r["pending"]), r["flags"]["failed"]
        if not control:
            for g, hit in zip(gs, hits):
                if g["action"] == "arrow":
                    assert hit == any([o["start"], o["end"]] == g["nodes"] for o in r["after"]["objects"])
                else:
                    assert g["action"] == "colour"
                    assert hit == any(o["id"] == g["nodes"][0] and o["colour"] == g["value"][0]
                                      for o in r["after"]["objects"])
    else:
        f = r["result"]
        extra, wrong = f["extra"], f["wrong"]
        ok, hits = f["exact"], f["hits"]
        changed, asked, refused = f["changed"], f["asked"], f["refused"]
        assert len(r["receipts"]) == len(r["calls"])
    assert len(hits) == len(goals)
    assert not ok or all(hits) and not extra and not wrong
    if control:
        hits = []
    choices = {p: assign(gs, es, p) for p in ("position", "target", "value")}
    assigned = choices["position"]
    slots = []
    prefix = True
    for i, (g, hit, selected) in enumerate(zip(gs, hits, assigned)):
        direct = selected is not None
        e = es[selected] if direct else None
        kinds = {p: mismatch(g, es[a[i]] if a[i] is not None else None) for p, a in choices.items()}
        kind = kinds["position"]
        direct_match = (i < len(es) and es[i]["tool"] == g["tool"] and
                        mismatch(g, es[i]) == "exact_call")
        why = "hit" if hit else "exact_without_effect" if kind == "exact_call" else kind
        assert g["action"] in PROPERTIES | {"scale", "dimensions", "rename", "arrow"}
        counterpart = bool(e and e["action"] == g["action"] and e["value"] and
                           g["value"] != e["value"] and any(
                               p["action"] == g["action"] and p["value"] == e["value"] for p in gs))
        slots.append(dict(position=i + 1, goal=g, hit=hit, reason=why,
                          callIndex=None if not direct else e["call"], callMatch=kind,
                          argumentTies={k: v for k, v in kinds.items() if k != "position" and v != kind},
                          anotherGoalsValue=counterpart, strictEditMatch=direct_match,
                          priorAll=all(hits[:i]), priorAny=any(hits[:i]),
                          priorStrict=prefix, noEditAtPosition=i >= len(es)))
        prefix = prefix and hit and direct_match
    unassigned = [e["call"] for j, e in enumerate(es) if j not in assigned]
    history = [c["type"].removeprefix("tool.") for c in r["calls"]]
    if not transfer:
        history = [dict(call=c, status=x["status"], matches=x.get("matches"))
                   for c, x in zip(history, r["receipts"])]
    return dict(id=case["id"], parent=case.get("parent", case["id"]), panel=panel,
                stage=stage, focus=case.get("focus"), control=(goals[0]["action"] if goals else
                    "ambiguous" if case.get("ambiguous") else "remark") if control else None,
                exact=ok, changed=changed, asked=asked, refused=refused,
                extra=extra, wrong=wrong, unassigned=unassigned, attempts=es, history=history,
                interruption=r.get("interrupted"), slots=slots, n=len(gs))

def slot_counts(pairs):
    pairs = list(pairs)
    missing = [r for r, s in pairs if s["reason"] == "missing"]
    return dict(
        n=len(pairs), parents=len({r["parent"] for r, _ in pairs}),
        outcomes=Counter(s["reason"] for _, s in pairs),
        callAlignment=Counter(s["callMatch"] for _, s in pairs),
        literalByOrder=sum(s["strictEditMatch"] for _, s in pairs),
        hitByOtherCall=sum(s["hit"] and s["callMatch"] != "exact_call" for _, s in pairs),
        incorrectWithAnotherGoalsValue=sum(not s["hit"] and s["anotherGoalsValue"] for _, s in pairs),
        noEditAtPosition=sum(s["noEditAtPosition"] for _, s in pairs),
        missingAsked=sum(r["asked"] for r in missing),
        missingRefused=sum(r["refused"] for r in missing),
        missingLastAction=Counter((r["history"][-1] if r["panel"] == "transfer"
                                   else r["history"][-1]["call"]) if r["history"] else "none"
                                  for r in missing),
        alternativeAlignments={p: Counter(s["argumentTies"].get(p, s["callMatch"])
                                          for _, s in pairs if not s["hit"])
                               for p in ("target", "value")})


def counts(rows):
    slots = [(r, s) for r in rows for s in r["slots"]]
    by_position = {}
    for i in sorted({s["position"] for _, s in slots}):
        at = [(r, s) for r, s in slots if s["position"] == i]
        by_position[i] = dict(all=slot_counts(at))
        if i > 1:
            for key in ("priorAll", "priorAny", "priorStrict"):
                by_position[i][key] = slot_counts((r, s) for r, s in at if s[key])
    families = defaultdict(list)
    for r in rows:
        families[r["parent"]].append(r["exact"])
    return dict(
        messages=len(rows), exact=sum(r["exact"] for r in rows),
        parents=len(families), allVariantsExact=sum(all(group) for group in families.values()),
        someVariantsExact=sum(any(group) for group in families.values()),
        effects=Counter("".join("1" if s["hit"] else "0" for s in r["slots"]) for r in rows),
        completeEffectsNotExact=sum(not r["exact"] and all(s["hit"] for s in r["slots"]) for r in rows),
        noAttempts=sum(not r["attempts"] for r in rows),
        noAttemptsAsked=sum(not r["attempts"] and r["asked"] for r in rows),
        asked=sum(r["asked"] for r in rows), refused=sum(r["refused"] for r in rows),
        emittedEdits=sum(len(r["attempts"]) for r in rows),
        unmatchedCalls=sum(len(r["unassigned"]) for r in rows),
        messagesUnmatched=sum(bool(r["unassigned"]) for r in rows),
        extraState=sum(any(e != "extraRevision" for e in r["extra"]) for r in rows),
        overRevision=sum("extraRevision" in r["extra"] for r in rows),
        wrongRequestedField=sum(bool(r["wrong"]) for r in rows),
        slots=slot_counts(slots), position=by_position,
        byAction={a: slot_counts((r, s) for r, s in slots if s["goal"]["action"] == a)
                  for a in sorted({s["goal"]["action"] for _, s in slots})})


def summarize(rows):
    edits = [r for r in rows if r["n"]]
    controls = [r for r in rows if not r["n"]]
    summary = {f"goals{n}": counts([r for r in edits if r["n"] == n]) for n in (1, 2, 3)}
    summary["multi"] = counts([r for r in edits if r["n"] > 1])
    summary["edits"] = counts(edits)
    summary["controls"] = dict(total=len(controls),
                               types=Counter(r["control"] for r in controls),
                               exact=sum(r["exact"] for r in controls) if controls[0]["panel"] == "transfer" else None,
                               changed=sum(r["changed"] for r in controls),
                               asked=sum(r["asked"] for r in controls))
    return summary


def matched(old, new):
    assert [r["id"] for r in old] == [r["id"] for r in new]
    result = {}
    for n in (1, 2, 3):
        both = [(a, b) for a, b in zip(old, new) if a["n"] == n]
        assert all([s["goal"] for s in a["slots"]] == [s["goal"] for s in b["slots"]] for a, b in both)
        def changed(a, b):
            return "gained" if b and not a else "lost" if a and not b else "kept" if a else "neither"
        result[n] = dict(exact=Counter(changed(a["exact"], b["exact"]) for a, b in both),
                         gained=[a["id"] for a, b in both if b["exact"] and not a["exact"]],
                         lost=[a["id"] for a, b in both if a["exact"] and not b["exact"]],
                         effects={i+1: Counter(changed(a["slots"][i]["hit"], b["slots"][i]["hit"])
                                               for a, b in both) for i in range(n)})
    return result


def write(name, data):
    path = OUT / name
    if not path.exists():
        with path.open("xb") as f:
            f.write(data)
    contents = path.read_bytes()
    if name.endswith(".gz"):
        contents, data = gzip.decompress(contents), gzip.decompress(data)
    assert contents == data, f"Existing file differs: {path}"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest, ledger, results = [], [], {}
    for panel in PANELS:
        for stage in STAGES:
            ledger.extend(audit(panel, stage, c, r) for c, r in source(panel, stage, manifest))
    for name in (*PANELS, "parameters79"):
        records = [r for r in ledger if r["panel"] == name or
                   (name == "parameters79" and r["panel"] != "transfer")]
        stages = {stage: [r for r in records if r["stage"] == stage] for stage in STAGES}
        measures = {stage: summarize(rows) for stage, rows in stages.items()}
        measures["order74_vs"] = {stage: matched(stages[stage], stages["order74"]) for stage in STAGES[:2]}
        results[name] = measures
        for stage in STAGES:
            d = measures[stage]["multi"]
            print(name, stage, d["exact"], "/", d["messages"], d["slots"]["outcomes"])
    body = "".join(json.dumps(r, separators=(",", ":")) + "\n" for r in ledger).encode()
    write("records.jsonl.gz", gzip.compress(body, mtime=0))
    write("sources.json", (json.dumps(manifest, indent=2) + "\n").encode())
    for panel, output in results.items():
        write(panel + ".json", (json.dumps(output, indent=2) + "\n").encode())


if __name__ == "__main__":
    main()
