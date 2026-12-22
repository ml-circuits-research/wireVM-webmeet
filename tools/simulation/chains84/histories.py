"""Read the archived call histories in records.jsonl.gz, without inference."""
from collections import Counter
import gzip
import json

from audit import OUT, STAGES, write


def attempts(row):
    for e in row["attempts"]:
        yield (e["tool"], e["action"], tuple(e["nodes"]), tuple(e["value"]))


def before(slot, row):
    # Establish which unique addresses had appeared in a successful lookup.
    # For an omitted tool the whole message is the only available upper bound.
    through = slot["callIndex"] - 1 if slot["callIndex"] else len(row["history"])
    calls = row["history"][:through]
    found = set()
    for call in calls:
        if call["call"] == "draw-find" and call["status"] == "found":
            assert len(call["matches"]) == 1
            found.update(call["matches"])
    return len(set(slot["goal"]["nodes"]) & found)


def groups(rows, transfer):
    duplicates, potential, history, effects = [], [], Counter(), Counter()
    lookups = {"missing": Counter(), "hit": Counter(), "arguments": Counter()}
    by_goal, continuation = {}, {}
    for r in rows:
        calls = list(attempts(r))
        if len(calls) != len(set(calls)):
            duplicates.append(r["id"])
        if r["extra"]:
            potential.append(r["id"])
        absent = [s for s in r["slots"] if s["reason"] == "missing"]
        if absent:
            state = ("noEdit" if not calls else "someEdits") + "/" + (
                "asked" if r["asked"] else "interrupted" if r["refused"] else "other")
            history[state] += len(absent)
        for i, s in enumerate(r["slots"]):
            reason = s["reason"]
            kind = reason if reason in ("hit", "missing") else "arguments"
            if not transfer:
                k = str(len(s["goal"]["nodes"])) + " roles, " + str(before(s, r)) + " found"
                lookups[kind][k] += 1
            by_goal.setdefault(s["goal"]["action"], Counter())[reason] += 1
            if i == 0 or not s["priorAll"]:
                continue
            key = f"{r['n']} goals, position {i+1}"
            t = continuation.setdefault(key, Counter())
            t["afterPriorEffects"] += 1
            if s["priorStrict"]:
                t["afterOrderedExactEdits"] += 1
            if s["hit"]:
                t["landed"] += 1
                continue
            t["missed"] += 1
            if reason == "missing":
                t["noMatchingTool"] += 1
                if r["asked"]:
                    t["noMatchingToolWithQuestion"] += 1
                if r["refused"]:
                    t["noMatchingToolInterrupted"] += 1
            if i >= len(calls):
                t["noFurtherEditAtAll"] += 1
            elif calls[i] in calls[:i]:
                t["repeatedEarlierEdit"] += 1
            if s["priorStrict"]:
                if s["noEditAtPosition"]:
                    effects["noLaterEdit"] += 1
                elif calls[i] in calls[:i]:
                    effects["repeatedEarlierEdit"] += 1
                else:
                    effects["differentEdit"] += 1
    return dict(duplicateAttemptMessages=duplicates,
                extraIncludingRevision=potential, missingByCallHistory=history,
                uniqueLookups=lookups if not transfer else None, actions=by_goal,
                afterCorrectPrefix=continuation, failedAfterStrictPrefix=effects)


if __name__ == "__main__":
    records = list(map(json.loads, gzip.open(OUT / "records.jsonl.gz")))
    stats = {}
    for panel in ("transfer", "parameters79"):
        transfer = panel == "transfer"
        stats[panel] = {}
        for stage in STAGES:
            multi = [r for r in records if (r["panel"] == "transfer") == transfer
                     and r["stage"] == stage and r["n"] > 1]
            stats[panel][stage] = groups(multi, transfer)
    write("histories.json", (json.dumps(stats, indent=2) + "\n").encode())
