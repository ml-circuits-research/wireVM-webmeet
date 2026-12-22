"""Offline census of supervised order74 transitions and already scored public controls."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import gzip
import json
import sys

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
RUNS = ROOT / "runs"
LINEAGE = ROOT / "tests/lineage/simulation"
RESULTS = ROOT.parent / "nlu-demo/benchmarks/webmeet/results/context"
OUT = LINEAGE / "context84"
ORDER = LINEAGE / "order74"
CHECKPOINT = "wireVSS-mass38-order74-731"
SCHEDULE_HASH = "deb26762fbb8d66c347a1ee55dce38dfef3a7fc18e1e5579d3ced4a9cedba302"
# Count requested board writes by operation. Search, selection, enumeration,
# inspection and clarification are separate decisions with no drawing effect.
WRITES = set("""arrow at bar bend clear clear-chart complete-link copy delete dimensions
group layout move node place reconnect redirect redo remove rename reset reverse
scale set shape shift stretch swap undo ungroup""".split())
NON_WRITES = set("""all ask ask-link cancel count examples explain export find help
include inspect inventory pair select""".split())
CONTROL = {"colour", "shape", "rename", "scale", "connect"}


def read(p):
    return json.loads(p.read_bytes())


def digest(p):
    result = sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            result.update(chunk)
    return result.hexdigest()


def literal(value):
    # Same literal atom tag as models/common/encoder.mjs. Decode only speaker
    # and turn numbers. No request words or answer labels are interpreted.
    h = 2166136261
    for b in ("v" + str(value)).encode():
        h = ((h ^ b) * 16777619) & 0xffffffff
    return h or 1


def edit_kind(op, step, constants):
    if not op.startswith("tool.draw-"):
        return None
    suffix = op.removeprefix("tool.draw-")
    assert suffix in WRITES | NON_WRITES, op
    if suffix in NON_WRITES:
        return None
    if suffix == "set":
        index = int(step[4])
        if not 0 <= index < len(constants):
            return "set:pointer"
        prop = constants[index]["id"].removeprefix("p.")
        return "rename" if prop == "label" else prop
    # draw-shape creates a new object. draw-set with p.shape edits an old one.
    return {"arrow": "connect", "shape": "createShape"}.get(suffix, suffix)


def stats():
    return dict(rows=0, withHistory=0, withUser=0, withAssistant=0, withOpenQuestion=0,
                immediatelyAfterQuestion=0, sixNodes=0, maskedRows=0,
                kinds=Counter(), edits=Counter(), operations=Counter(), editSequences=Counter(),
                controlShapes=Counter(), supervisedPrefixes=Counter(), activeProfile=Counter())


def observe(counts, *, roles, axis, immediate, nodes, masked, kind, edits, active):
    counts["rows"] += 1
    counts["withHistory"] += bool(roles)
    counts["withUser"] += "u" in roles
    counts["withAssistant"] += "a" in roles
    counts["withOpenQuestion"] += bool(axis)
    counts["immediatelyAfterQuestion"] += immediate
    counts["sixNodes"] += nodes == 6
    counts["maskedRows"] += masked
    counts["kinds"][kind] += 1
    counts["edits"][str(len(edits))] += 1
    counts["operations"].update(edits)
    if edits and len(edits) <= 3 and all(e in CONTROL for e in edits):
        counts["editSequences"][" ".join(edits)] += 1
        if len(edits) < 3:
            counts["controlShapes"][edits[0] if len(edits) == 1 else "pair"] += 1
    if edits:
        first = active[0].removeprefix("tool.")
        counts["supervisedPrefixes"][first] += 1
    counts["activeProfile"].update(o for o in active if o.startswith("tool.profile-"))


def training(schedule, model, classes, constants):
    by_scope, by_source, by_zone = (defaultdict(stats) for _ in range(3))
    all_ops = Counter()
    evidence = []
    mixed_parents, mixed_roles = set(), Counter()
    zone_controls = Counter()
    sources = schedule["sources"]
    assert set(sources) == set(model["coverage"])
    speaker = {literal(k): k[0] for k in ("user", "assistant")}
    class_id = {name: i for i, name in enumerate(classes)}
    node = class_id["draw.node"]
    question = class_id["profile.question"]
    answer = class_id["profile.answer"]
    channel = class_id["channel.turn"]
    catalog = len(constants)
    checked = Counter()
    for key, entry in sources.items():
        folder = RUNS / key
        trace = folder / "input4.jsonl"
        pack = folder / "input4.npz"
        meta = read(folder / "input4.json")
        receipt = model["coverage"][key]
        menu = meta["menu"]
        assert digest(trace) == entry["trace"] == receipt["trace"] == meta["trace"], key
        assert entry["rows"] == receipt["rows"] == meta["rows"]
        assert menu["dataset"] == model["params"]["menu"] and menu["constants"] == catalog
        assert menu["slots"][menu["ops"].index("tool.draw-set")] == ["target", "property", "value"]
        if "packed" in entry:
            assert digest(pack) == entry["packed"]
            checked["explicitPackHashes"] += 1
        if "weights" in entry:
            path = LINEAGE / entry["weightFile"]
            assert digest(path) == entry["weights"]
            weights = np.fromfile(path, dtype="<f4")
            assert len(weights) == entry["rows"] and (weights > 0).all()
        rows = by_source[key]
        if not entry["rows"]:
            assert not receipt["decisions"] and not trace.stat().st_size
            continue
        with np.load(pack, allow_pickle=False) as z:
            assert not z["dev"].any()
            lens, wire, types, gold, mem, offset, edge, sizes, atoms = (
                z[k] for k in ("lens", "wire", "types", "gold", "memory", "offset", "edges", "sizes", "atoms"))
            keep = z["mask"] > 0 if "mask" in z else np.ones(len(gold), bool)
        ops = menu["ops"]
        counted = Counter(ops[x] or "STOP" for x in gold[keep, 2])
        assert counted == receipt["operations"] and len(gold) == receipt["decisions"]
        assert int((~keep).sum()) == receipt["masked"]
        all_ops.update(counted)
        checked["decisions"] += len(gold)
        checked["masked"] += receipt["masked"]
        assert len(lens) == entry["rows"] and lens.sum() == len(wire)
        cuts = np.r_[0, np.flatnonzero(np.diff(gold[:, 0])) + 1, len(gold)]
        starts = lens.cumsum() - lens
        positions = sizes.cumsum() - sizes
        assert len(cuts) == len(lens) + 1
        zone = entry.get("zone", "earlier")
        with trace.open("rb") as f:
            for i, (line, begin, n) in enumerate(zip(f, starts, mem, strict=True)):
                row = json.loads(line)
                ctx = row.get("context", row)
                assert ctx["condition"] == "input4" and ctx["world"] == n
                roles = "".join(v[0] for v in ctx["turns"])
                assert bool(roles) == bool(ctx["history"])
                first, end = cuts[i:i+2]
                assert gold[first, 0] == i and not gold[end-1, 2] and keep[end-1]
                before = wire[begin:begin+gold[first, 1]]
                tags = types[before]
                # The pre-decision prefix has exactly the recorded history,
                # then the current visitor. Ignore the appended teacher calls.
                turns = before[tags == channel]
                actual = "".join(speaker[int(atoms[positions[t]+4, 1])] for t in turns)
                assert actual == roles + "u", (key, i, actual, roles)
                world = tags[:n]
                nodes = int((world == node).sum())
                pending = set(np.flatnonzero(world == question).tolist())
                for a in before[:n][world == answer]:
                    q = int(edge[offset[a], 0]) - catalog
                    pending.remove(q)
                assert len(pending) <= 1
                axis = None
                immediate = False
                if pending:
                    q = before[pending.pop()]
                    index = int(edge[offset[q], 0])
                    assert constants[index]["type"] == "profile.axis"
                    axis = constants[index]["id"].removeprefix("axis.")
                    # The profile tool numbers its question at 0 for a preset
                    # or at the count of completed user turns at issue time.
                    num = roles.count("u")
                    turn = int(atoms[positions[q]+4, 1])
                    assert any(literal(i) == turn for i in range(num+1))
                    immediate = turn == literal(num)
                    if immediate:
                        assert roles.endswith("a") and int(atoms[positions[turns[-2]]+8, 1]) == turn
                else:
                    assert not (world == question).any() or (world == answer).any()
                mask = keep[first:end-1]
                masked = not mask.all()
                steps = gold[first:end-1][mask]
                active = [ops[k] for k in steps[:, 2]]
                edits = [v for op, step in zip(active, steps, strict=True)
                         if (v := edit_kind(op, step, constants)) is not None]
                profile = any(o.startswith("tool.profile-") for o in active)
                if edits:
                    kind = "mixed" if profile else "editOnly"
                    if axis:
                        assert not masked
                        if not profile:
                            assert all(o.startswith("tool.draw-") for o in active)
                else:
                    kind = "profileWithoutEdit" if profile else "other"
                if zone == "A":
                    mixed_parents.add(row["parent"])
                    mixed_roles[roles] += 1
                    assert row["before"] != row["after"] and immediate and roles == "ua" and nodes
                    assert active[:2] == ["tool.profile-close", "tool.profile-infer"]
                    assert active[-1] == "tool.profile-ask" and kind == "mixed"
                    assert sum(op.startswith("tool.profile-") for op in active) == 3
                    zone_controls["A_closeInferEditAsk"] += 1
                if zone == "B" and edits:
                    assert roles and not axis and len(edits) == 1 and not profile
                    zone_controls["B_editAfterNonInterview"] += 1
                if key == "interrupted39":
                    assert roles == "uaua" and axis and not immediate and nodes == 1
                    assert active[0] == "tool.profile-close" and kind == "profileWithoutEdit"
                    zone_controls["interrupted39_finalReply"] += 1
                scopes = ["all", kind]
                if roles:
                    scopes.append("visibleHistory")
                if axis:
                    part = "immediate" if immediate else "olderQuestion"
                    scopes += ["pending", "pending/" + kind, part, part + "/" + kind]
                    if roles in ("a", "ua"):
                        label = "assistantOnly" if roles == "a" else "userThenAssistant"
                        scopes += [label, label + "/" + kind]
                        if nodes:
                            scopes.append(label + "/board/" + kind)
                        if nodes == 6:
                            scopes.append(label + "/six/" + kind)
                        if axis == "lead":
                            scopes += [label + "/lead", label + "/lead/" + kind]
                            if nodes == 6:
                                scopes.append(label + "/lead/six/" + kind)
                        if kind == "editOnly" and (axis == "lead" or roles == "ua"):
                            evidence.append(dict(source=key, line=i+1, roles=roles, nodes=nodes,
                                                 axis=axis, active=active, edits=edits))
                else:
                    scopes += ["noPending", "noPending/" + kind]
                    if not roles and nodes == 6:
                        scopes.append("noHistory/six/" + kind)
                if len(edits) >= 2:
                    scopes += ["severalEdits", "severalEdits/" + kind]
                    if axis:
                        scopes.append("severalEdits/pending/" + kind)
                if axis and nodes and immediate:
                    scopes.append("immediate/board/" + kind)
                if axis and nodes and roles.count("u") == 1 and immediate:
                    scopes.append("onePriorUser/board/" + kind)
                record = dict(roles=roles, axis=axis, immediate=immediate, nodes=nodes, masked=masked,
                              kind=kind, edits=edits, active=active)
                observe(rows, **record)
                observe(by_zone[zone], **record)
                for s in scopes:
                    observe(by_scope[s], **record)
    assert all_ops == schedule["operations"] and by_scope["all"]["rows"] == schedule["rows"]
    assert len(mixed_parents) == schedule["zones"]["A"]["families"]
    assert sum(r["rows"] for r in by_zone.values()) == schedule["rows"]
    return dict(checked=checked, zoneChecks=zone_controls, mixedParents=len(mixed_parents), mixedRoles=mixed_roles,
                scopes=by_scope, zones=by_zone, sources=by_source, shortExamples=evidence)

def control(weights):
    folder = RESULTS / "parameters79/order74/open-question"
    info = read(folder / "lead.json")
    paired = read(folder / "paired.json")
    original = (RESULTS / "stories35/controls" / CHECKPOINT / "diagram.jsonl").read_bytes()
    opened = gzip.decompress((folder / "lead.jsonl.gz").read_bytes())
    ledger = read(ORDER / "transport-diagram.json")
    assert ledger["weights"] == info["weights"] == paired["weights"] == weights
    assert info["initial"]["axis"] == "lead" and info["initial"]["turn"] == 0
    assert info["reader"] == ledger["reader"]
    assert sha256(original).hexdigest() == paired["closedRaw"]
    assert sha256(opened).hexdigest() == paired["openRaw"] == info["raw"]
    # The archived control records the frozen syntax digest even where the
    # ordered transport changed it. Check both receipts without rewriting either.
    differences = {r["id"]: r for r in ledger["differences"]}
    seen = set()
    by_group = defaultdict(Counter)
    both = Counter()
    changed = []
    for a, b in zip(map(json.loads, original.splitlines()), map(json.loads, opened.splitlines()), strict=True):
        assert a["invoked"] and b["invoked"] and a["weights"] == weights
        assert a["script"] == ledger["adapted"]
        assert all(a[k] == info[k] for k in ("casesSha256", "fixtureSha256", "deltaSha256"))
        assert all(a[k] == b[k] for k in ("id", "group", "before"))
        i = a["id"]
        assert i not in seen
        seen.add(i)
        if i in differences:
            assert sha256(differences[i]["prior"].encode()).hexdigest() == a["syntax"]
            assert sha256(differences[i]["syntax"].encode()).hexdigest() == b["syntax"]
        else:
            assert a["syntax"] == b["syntax"]
        data = dict(n=1, closedPass=a["pass"], closedEffect=a["effect"], closedProfile=a["profileChanged"],
                    openedPass=b["pass"], openedEffect=b["effect"], openedProfile=b["profileChanged"],
                    gained=b["pass"] and not a["pass"], lost=a["pass"] and not b["pass"],
                    bothPass=a["pass"] and b["pass"], sameCalls=a["calls"] == b["calls"],
                    scored=bool(b["scores"]), observations=b["scores"],
                    boardRightProfileChanged=b["effect"] and b["profileChanged"],
                    changedBoth=a["profileChanged"] and b["profileChanged"])
        by_group[a["group"]].update(data)
        both.update(data)
        if b["profileChanged"]:
            changed.append(dict(id=i, group=a["group"], closedPass=a["pass"], openedEffect=b["effect"],
                                scores=b["scores"], calls=[c["type"] for c in b["calls"]]))
    assert set(differences) <= seen and len(seen) == ledger["handed"] == paired["total"]
    for arm in ("closed", "opened"):
        assert both[arm+"Pass"] == paired[arm]["pass"] and both[arm+"Profile"] == paired[arm]["profileChanged"]
        assert both[arm+"Effect"] == paired[arm]["effect"]
    assert both["scored"] == info["scored"] and both["sameCalls"] == paired["sameCalls"]
    assert all(both[key] == len(paired[key]) for key in ("lost", "gained"))
    return dict(closedRaw=paired["closedRaw"], openRaw=paired["openRaw"],
                transport=digest(ORDER / "transport-diagram.json"), adapted=sorted(differences),
                sameOrderedSyntax=len(seen), total=both, byGroup=by_group, profileChanges=changed)


def transfer(weights):
    folder = LINEAGE / "lookup41"
    meta = read(folder / "wireVSS-order74-transfer.json")
    raw = gzip.decompress((folder / "wireVSS-order74-transfer.jsonl.gz").read_bytes())
    assert sha256(raw).hexdigest() == meta["raw"] and meta["weights"] == weights
    by_width = defaultdict(Counter)
    parents = set()
    for line in raw.splitlines():
        r = json.loads(line)
        parents.add(r["parent"])
        flags = r["base"]["flags"]
        by_width[str(flags["goals"])].update(dict(n=1, **flags))
    for width, counts in by_width.items():
        assert counts == meta["totals"]["base/goals-"+width]
    assert sum(by_width.values(), Counter()) == Counter(meta["totals"]["base"])
    return dict(parents=len(parents), raw=meta["raw"], totals=by_width)


def report():
    schedule = read(ORDER / "schedule.json")
    manifest = RUNS / "mass38" / (CHECKPOINT + ".json")
    model = read(manifest)
    audit = read(ORDER / "audit.json")["archives"]["wireVSS"]
    classes = read(LINEAGE / "coverage/classes.json")
    menu = LINEAGE / "product38/menu.json"
    assert digest(menu) == schedule["menu"]
    assert digest(manifest) == audit["manifest"] and model["sha256"] == audit["archive"]
    assert digest(ORDER / "schedule.json") == SCHEDULE_HASH == model["params"]["relabel"]
    assert schedule["rows"] == 189560 and schedule["stage"] == "order74"
    assert classes["dataset"] == model["params"]["menu"]
    audit_rows = training(schedule, model, classes["classes"], read(menu)["constants"])
    assert audit_rows["checked"]["decisions"] == audit["decisionsPerPass"]
    assert audit_rows["checked"]["masked"] == audit["maskedPerPass"]
    # Preserve a compact index to exact source rows and their trace digests.
    for key, values in audit_rows["sources"].items():
        for name in ("operations", "editSequences", "controlShapes", "supervisedPrefixes", "activeProfile"):
            del values[name]
        values["trace"] = schedule["sources"][key]["trace"]
    replies = RESULTS / "mass38/replies41"
    profile = read(replies / "order74.json")["stages"][CHECKPOINT]
    assert profile["weights"] == audit["archive"]
    assert digest(replies / profile["file"]) == profile["sha256"]
    return dict(checkpoint=CHECKPOINT, weights=audit["archive"], schedule=SCHEDULE_HASH,
                classes=digest(LINEAGE / "coverage/classes.json"), counts=audit_rows,
                control=control(audit["archive"]), transfer=transfer(audit["archive"]), profile=profile)


if __name__ == "__main__":
    assert sys.argv[1:] in ([], ["--write"])
    out = OUT / "coverage.json"
    body = json.dumps(report(), indent=2, sort_keys=True) + "\n"
    if sys.argv[1:] and not out.exists():
        OUT.mkdir(parents=True, exist_ok=True)
        with out.open("x") as dest:
            dest.write(body)
    assert out.read_text() == body
    print(out, digest(out))
