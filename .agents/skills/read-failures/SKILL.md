---
name: read-failures
description: Read the cases a model misses one by one, group them by cause with counts and one real example each, and say what the training data teaches about each cause. No repair. Use when a brief asks why a model fails on a set, or what data to write next.
---

# Read failures

The coordinator gives: the model (archive and its hash), the sets to read, and the result files of a measurement (skill `measure-a-model`), or permission to measure first. If one is missing, say so and stop.

`S=/home/salboaie/work/sopworlds`, `M=$S/wireVM-webmeet`; from `$M`, `. tools/simulation/starts162/home.sh` sets `BATCH` and `CASES`.

1. Read `AGENTS.md`, the "Known wrong" note in the newest section of `$S/nlu-demo/benchmarks/webmeet/results/context/release162/README.md`, `$S/nlu-demo/benchmarks/webmeet/results/context/README.md` and `results/context/starts162/README.md`, and the `README.md` of each case set. A set marked "read totals only" or "independent" (today `graph-requests`, `references`) is not read case by case: give its totals and stop there. Development sets may be read. Sealed sets of the reviewer are not yours.
2. Per-case results:
   - `tools/simulation/starts162/evaluate.sh` writes `OUT.json` (merged) with `rows`: `id, exact, right, missingNode, extraNode, lostNode, got, links, wanted, status, program` (the calls the model wrote);
   - `messages.mjs` writes, per archive, `rows` with `id, right, exact, destroyed`;
   - a fit writes `runs/vNN/fits/NAME-wrong.json`, trained rows still wrong.
   Join each row with its case by `id` (the board before, the text, what is expected).
3. Read every failure, or a random sample of at least 40 when there are more, one by one: the text, the board, what was expected, the calls the model chose, the drawing that resulted. Decide for each, from the evidence only:
   - the policy chose the wrong operation, or none, or one too many;
   - the policy's hints were right and the tool resolved them wrongly (the receipts say how each decision was made);
   - the reader or the splitter cut the message wrongly;
   - the case expects something the words do not ask for;
   - the menu has no tool for it.
   Never credit the model with what a tool did, nor blame it for what the tool did.
   For drawing sets, `python3 tools/simulation/starts162/faults.py CASES.jsonl OUT.json` gives a first split (missing node, extra node, links); it prints texts, so developer-visible sets only.
4. Group by cause. For each group: the count, its share of the failures in percent, one real example (id, text, expected, got).
5. What the training data teaches about each cause, counted in `$BATCH/authored/*.jsonl` (and the older batches if the cause is old):
   - how many written messages ask in that way, and what operations they declare: `python3 tools/simulation/starts162/counted-gaps.py ROWS.json …` (outputs of `messages.mjs` on kept-out messages) counts ways of pointing and operations;
   - which three-word wordings of the cases no taught row holds: `python3 tools/simulation/starts162/unseen-wording.py RESULT_FOLDER ROWS.jsonl …` (give the rows: its default paths are old runs);
   - rows that teach the opposite (see `$BATCH/left-out.jsonl` for earlier contradictions).
   A search of your own over the training files is for counting only; nothing of it reaches a model, a tool or the page. State the counts beside the failure counts: "asked this way in 12 of 126,328 messages; fails in 9 of 14 cases".
6. No repair, no new data, no change to code, cases or batches. Do not write a brief for writers that quotes a case.

Limits: read-only, except notes in `runs/` if you need them. Never show a case to a language model.

Report, at most 35 lines: model and hash, sets and their status; failures read of how many; one line per cause: count, percent, example, what the data teaches with counts; what you could not decide and why; sets read only in total.
