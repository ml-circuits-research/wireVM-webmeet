"""Offline census of mass38 training inputs and existing visible interruption trials."""
from collections import Counter, defaultdict
from hashlib import sha256
from pathlib import Path
import json
import argparse
import sys

import numpy as np


ROOT = Path(__file__).resolve().parents[3]
LINEAGE = ROOT / "tests/lineage/simulation"
OUT = LINEAGE / "conversationPlans38"
RESULTS = ROOT.parent / "nlu-demo/benchmarks/webmeet/results/context"
DEV = ROOT.parent / "sop-llm-dataset/datasets/profiling/interview-v6/development"
STAGES = ("query", "pilot", "pairs")
SCORE = ("tool.profile-infer", "tool.profile-observe")


def read(path):
    return json.loads(path.read_bytes())


def lines(path):
    return list(map(json.loads, path.read_bytes().splitlines()))


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


classes = read(LINEAGE / "coverage/classes.json")["classes"]
constants = read(LINEAGE / "product38/menu.json")["constants"]
bank = {q["id"]: q for q in read(OUT / "contract.json")["bank"]}


def quartiles(values):
    return np.quantile(values, [.25, .5, .75]).tolist() if values else []


def grouped(rows, key, summarize):
    groups = defaultdict(list)
    for row in rows:
        groups[row[key]].append(row)
    return {k: summarize(g) for k, g in sorted(groups.items())}


def previous_events():
    # The first 510 replies are scheduled. Join the subsequent interleaved
    # replies to the executor receipts by both SOP and label digest.
    events = {}
    for doc in lines(LINEAGE / "interleaved/interleaved.jsonl"):
        prior = []
        for event in doc["events"]:
            if event["kind"] == "reply":
                events[510 + len(events)] = (event, tuple(prior))
            prior.append(event["kind"])
    assert len(events) == 862
    return events


def packed(source, receipt):
    path = ROOT / "runs" / source / "input4"
    meta = read(path.with_suffix(".json"))
    trace = path.with_suffix(".jsonl")
    assert receipt["trace"] == meta["trace"] == digest(trace)
    assert receipt["data"] == meta.get("accepted")
    menu = meta["menu"]
    assert menu["constants"] == len(constants)
    ops = menu["ops"]
    with np.load(path.with_suffix(".npz")) as z:
        assert not z["dev"].any()
        lens, types, wire, gold, memory, edges, offset = (
            z[k] for k in ("lens", "types", "wire", "gold", "memory", "edges", "offset"))
        mask = z["mask"] if "mask" in z else np.ones(len(gold))
    assert receipt["operations"] == Counter(ops[i] or "STOP" for i in gold[mask > 0, 2])
    assert receipt["masked"] == (mask == 0).sum()
    raw = lines(trace)
    assert len(lens) == len(raw) == receipt["rows"]
    starts = np.r_[0, lens.cumsum()]
    steps = np.r_[0, np.flatnonzero(np.diff(gold[:, 0])) + 1, len(gold)]
    assert len(steps) == len(starts)
    events = previous_events() if source == "exchanges-v1" else {}
    for i, item in enumerate(raw):
        first, end = steps[i:i+2]
        assert gold[end-1, 2] == 0 and gold[first, 0] == i
        actions = [ops[k] for k in gold[first:end-1, 2]]
        if not any(a.startswith("tool.profile-") for a in actions):
            continue
        context = item.get("context", item)
        assert context["condition"] == "input4" and context["world"] == memory[i]
        world = wire[starts[i]:starts[i]+memory[i]]
        counts = Counter(classes[c] for c in types[world])
        board = sum(counts["draw." + name] for name in ("node", "edge", "object", "group"))
        roles = "".join(t[0] for t in context["turns"])
        live = types[wire[starts[i]:starts[i]+gold[first, 1]]]
        syntax = int((live == classes.index("profile.live-source")).sum())
        assert syntax > 0
        prior = None
        if i in events:
            event, prior = events[i]
            assert event["syntax"] == item["syntax"] and event["calls"] == item["labels"]
        same_context = bool(board and roles == "aua" and counts["profile.question"] == 1)
        if same_context:
            assert prior == ("D",) and not counts["profile.answer"]
        scores = []
        axis = status = None
        masked = False
        for j, name in enumerate(actions, start=first):
            if name == "tool.profile-close":
                question = world[gold[j, 3] - len(constants)]
                assert classes[types[question]] == "profile.question"
                links = edges[offset[question]:offset[question+1], 0]
                axis, = [int(k) for k in links if k < len(constants) and constants[k]["type"] == "profile.axis"]
                status = constants[gold[j, 4]]["id"]
                masked = not mask[j+1]
            if name in SCORE:
                assert mask[j]
                scores.append((gold[j, 3], name, int(constants[gold[j, 4]]["id"].split(".")[1])))
        target = next((v for v in scores if v[0] == axis), None)
        if "tool.profile-retract" in actions:
            category = "replacement" if scores else "withdrawal"
        elif target:
            category = target[1].split("-")[1]
        elif scores:
            category = "otherAxisOnly"
        elif masked:
            category = "unknownBoundary"
        elif status:
            category = {"status.declined": "decline", "status.answered": "noScore"}[status]
        else:
            assert actions == ["tool.profile-ask"]
            category = "opener"
        yield dict(index=i, kind=category, board=board, roles=roles, priorAnswers=counts["profile.answer"],
                   priorWithdrawals=counts["profile.retraction"], questions=counts["profile.question"],
                   shape=same_context, syntax=syntax, score=target[2] if target else None,
                   axis=constants[axis]["id"] if axis is not None else None,
                   status=status, nScores=len(scores), reader=item.get("input", item.get("syntax")))


def summarize(rows):
    return dict(rows=len(rows), distinctSyntax=len({r["reader"] for r in rows}),
                objects=Counter(r["board"] for r in rows), roles=Counter(r["roles"] for r in rows),
                questions=Counter(r["questions"] for r in rows),
                withEarlierAnswer=sum(r["priorAnswers"] > 0 for r in rows),
                withEarlierWithdrawal=sum(r["priorWithdrawals"] > 0 for r in rows),
                close=Counter(r["status"] for r in rows if r["status"]),
                askedScores=Counter(r["score"] for r in rows if r["score"]),
                scoresPerReply=Counter(r["nScores"] for r in rows),
                syntaxQuartiles=quartiles([r["syntax"] for r in rows]))


def partition(rows):
    outcomes = Counter(r["outcome"] for r in rows)
    correct, opposite = outcomes["correct"], outcomes["opposite"]
    decided = correct + opposite
    return dict(n=len(rows), outcome=outcomes,
                correct=correct, opposite=opposite, neutral=outcomes["neutral"],
                noAxisScore=len(rows)-decided-outcomes["neutral"],
                failures=outcomes["readerFailed"] + outcomes["failed"] + outcomes["noTrial"],
                correctOverDecided=correct / decided if decided else None,
                score=Counter(r["score"] for r in rows if r["score"]),
                extraAxes=sum(r["extra"] for r in rows))


def trials(key, report=None):
    path = RESULTS / key
    if report:
        assert digest(path) == report["raw"][key]
    inputs = {r["id"]: r for r in lines(DEV / "readings/rvss.jsonl") if r["turn"] == 1}
    rows, by_axis = [], defaultdict(dict)
    records = lines(path)
    weights, = {r["weights"] for r in records}
    mode, = {r["mode"] for r in records}
    if report:
        assert weights == report["weights"] and mode == report["mode"]
    assert len(records) == len(inputs) and {r["id"] for r in records} == set(inputs)
    for raw in records:
        prior, reply = raw["open"], raw["reply"]
        axis = raw["fixture"]
        if report:
            q, = prior["view"]["questions"]
            assert q["axis"] == axis and q["prompt"] == bank[axis]["question"]
            assert q["status"] is None and not prior["view"]["observations"]
            assert not prior["objects"][1] and prior["objects"][0]
            assert prior["calls"][0]["type"].startswith("tool.draw-")
            assert prior["error"] or prior["response"]
        reading = inputs[raw["id"]]
        assert reading["input"] == raw["answer"]
        n = len((reading["syntax"] or "").strip().splitlines())
        score = None
        extra = False
        if not reply:
            outcome = "readerFailed" if raw["readerFailure"] else "noTrial"
        elif not reply["invoked"] or reply["error"]:
            outcome = "failed"
        else:
            obs = reply["view"]["observations"][len(prior["view"]["observations"]):]
            score = next((o["score"] for o in obs if o["axis"] == axis), None)
            assert score == reply["score"]
            extra = any(o["axis"] != axis for o in obs)
            if score:
                direction = (score-3) * raw["expected"]
                outcome = "correct" if direction > 0 else "opposite" if direction < 0 else "neutral"
            elif obs:
                outcome = "otherAxisOnly"
            elif reply["closed"]:
                outcome = "closedEmpty"
            else:
                outcome = "stillOpen"
        by_axis[axis][raw["expected"]] = score
        rows.append(dict(outcome=outcome, score=score, extra=extra, objects=len(prior["objects"][0]),
                         direction="high" if raw["expected"] > 0 else "low", size=n,
                         group=bank[axis]["group"], drawingFailed=bool(prior["error"])))
    all_rows = partition(rows)
    if report:
        expected = report["profile"]
        assert all_rows["correct"] == expected["right"]
        assert all_rows["opposite"] + all_rows["neutral"] == expected["wrongOrNeutral"]
        assert all_rows["noAxisScore"] == expected["unscored"]
    assert len(rows) == 108 and len(by_axis) == 54
    paired = Counter()
    for scores in by_axis.values():
        low, high = scores[-1], scores[1]
        paired["missing" if not low or not high else "bothRight" if low < 3 < high else
               "sameNumber" if low == high else "other"] += 1
    sizes = lambda group: quartiles([r["size"] for r in group])
    return dict(path=key, sha256=digest(path), weights=weights, mode=mode, all=all_rows,
                byDirection=grouped(rows, "direction", partition), byDomain=grouped(rows, "group", partition),
                byObjects=grouped(rows, "objects", partition), drawingsRejected=sum(r["drawingFailed"] for r in rows),
                byAxisPair=paired, syntaxQuartiles=dict(readable=sizes([r for r in rows if r["size"]]),
                    closedEmpty=sizes([r for r in rows if r["outcome"] == "closedEmpty"]),
                    anyScore=sizes([r for r in rows if r["score"] or r["extra"]])))


def main():
    sources, packs, stages, dev = {}, {}, {}, {}
    for stage in STAGES:
        both = []
        for report in read(RESULTS / "mass38" / (stage + ".json")):
            key = report["key"]
            fit = read(ROOT / "models" / report["mode"] / "weights/candidates/mass38" / (key + ".json"))
            assert fit["sha256"] == report["weights"] and fit["params"]["inputCondition"] == "input4"
            profile = {k: v for k, v in fit["coverage"].items()
                       if any(a.startswith("tool.profile-") for a in v["operations"])}
            both.append((fit["params"]["passes"], profile))
            path, = [k for k in report["raw"] if k.endswith("/interruptions.jsonl")]
            dev[key] = trials(path, report)
        assert len(both) == 2 and both[0] == both[1]
        passes, profile = both[0]
        for name, receipt in profile.items():
            if name in sources:
                assert sources[name] == receipt
            else:
                sources[name] = receipt
                packs[name] = list(packed(name, receipt))
        rows = [r for name in profile for r in packs[name]]
        matched = [r for r in rows if r["shape"]]
        assert matched == [r for r in packs["exchanges-v1"] if r["shape"]]
        stages[stage] = dict(passes=passes, sources=list(profile), profileRowsPerPass=len(rows),
            byBoard=grouped([dict(r, present=bool(r["board"])) for r in rows], "present",
                            lambda g: Counter(r["kind"] for r in g)))
    return dict(training={k: dict(trace=sources[k]["trace"], byTarget=grouped(v, "kind", summarize))
                          for k, v in packs.items()}, stages=stages,
                oldDrawingInterruptions=[{k: r[k] for k in ("index", "axis", "board", "kind", "score")}
                                         for r in matched], development=dev)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--check", action="store_true")
    modes.add_argument("--stage", help="Read completed mass38 interruption logs independently.")
    parser.add_argument("--mode", choices=["wireVSS", "toolVSS"])
    args = parser.parse_args()
    if args.stage:
        results = {}
        for mode in [args.mode] if args.mode else ["wireVSS", "toolVSS"]:
            key = f"{mode}-mass38-{args.stage}-731"
            path = f"stories35/controls/{key}/interruptions.jsonl"
            if (RESULTS / path).is_file():
                completed = (RESULTS / path).read_bytes().count(b"\n")
                if completed < 108:
                    print(f"{key} incomplete ({completed}/108), skipped.", file=sys.stderr)
                    continue
                results[key] = trials(path)
        if not results:
            parser.error("No completed interruption logs for this stage and mode")
        print(json.dumps(results, indent=2))
    else:
        if args.mode:
            parser.error("--mode requires --stage")
        result = json.dumps(main(), sort_keys=True, separators=(",", ":")) + "\n"
        if args.check:
            assert result == (OUT / "interruption-audit.json").read_text()
            print("All packed profile counts and development trial summaries match.")
        else:
            print(result, end="")
