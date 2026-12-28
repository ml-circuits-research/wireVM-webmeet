---
name: measure-a-model
description: Measure one policy archive of wireVM-webmeet on the path of the page over every case set that release162/README.md reports, and give one table in percent beside the models already measured, with cases read behind the numbers. Use when a brief asks how good a fitted or proposed model is.
---

# Measure a model

The coordinator gives: a name, the archive (`.zip` of wireVSS, textVSA or toolVSS), and the models to compare with (default: the columns of the newest table in `$S/nlu-demo/benchmarks/webmeet/results/context/release162/README.md`). If one is missing, say so and stop.

`S=/home/salboaie/work/sopworlds`, `M=$S/wireVM-webmeet` (or your worktree of it), `P=$S/external/Ploinky-Worker/bin/pworker.mjs`, `K=$S/nlu-demo/benchmarks/webmeet/cases/context/kept162`, `export PWORKER_HOME=$S/.pworker-home`. Every command runs from `$M` with `< /dev/null`.

1. Read `AGENTS.md`, the newest table in `$S/nlu-demo/benchmarks/webmeet/results/context/release162/README.md` (its table is the form of yours), the `README.md` of every case set below (status of each: independent, used for choosing, or development) and `$S/nlu-demo/benchmarks/webmeet/README.md`. The model sees the board and the text only; the real tools execute its calls and the drawing is compared. Never give a case to a language model.
2. Settings to write down: `git rev-parse --short HEAD` (the tools), `sha256sum ARCHIVE`, version of execution (20) and splitter (`cutter-r3.json`, or `chunker-i8.sc.gz` for `textVSA`) as in `release162/README.md`.
3. The sets of `compare3`, registered as a CPU job:
   - For `wireVSS` / `toolVSS` (rVSS + `cutter-r3.json`):
     `node $P job run --purpose measure:NAME --name measure-NAME -- bash tools/simulation/compare3/measure.sh NAME ARCHIVE 8`
   - For `textVSA` or any model fitted with `syntacticChunker` (exact page path `messageReading`, `WHOLE=20`, NO rVSS):
     `node $P job run --purpose measure:NAME --name measure-NAME -- env HOOKS=chunker-hooks.mjs WEBMEET_CHUNKER=models/textVSA/weights/chunker-i8.sc.gz bash tools/simulation/compare3/measure.sh NAME ARCHIVE 8`
   (Pass the same `HOOKS=chunker-hooks.mjs WEBMEET_CHUNKER=models/textVSA/weights/chunker-i8.sc.gz` env to `kept.sh` and `probes.sh` below!)
   It writes `runs/compare/m/NAME` (refuses if it exists) and ends with the table of `compare3/table.py`: the five sets of `cases/context/starts162` (1,049 whole drawings, a node lost), 300 edits, 89 negations (`negation8/dev.jsonl`), rare operations (round 14), impossible requests (absent) and 272 arrow ends (`table.py` calls this line "kept-out messages"). The output of the job is in `$PWORKER_HOME/control/data/JOB/command.log`. It reads copies below `runs/compare/sets` and `runs/v36/ends-*.jsonl`; they equal `$K/round14`, `$K/absent`, `$K/arrow-ends` (checked 28 December).
4. Questions of fact (202 in `knowledge163/heldout.jsonl`; older baselines counted 190, leaving out 12 that stood word for word in old training rows, named in the batch's `left-out.jsonl`; check whether the output already leaves them out, and say how you counted):
   `mkdir -p runs/compare/kept/NAME && bash tools/simulation/starts162/known.sh ARCHIVE runs/compare/kept/NAME/known`
5. Messages kept out of the fits: `messages.mjs` reads plain JSON lines and counts only ids ending in `-w`. For `round17` (457) and `before-round14` (1,918, "written messages kept out"):
   `zcat $K/round17.jsonl.gz > runs/compare/kept/NAME/round17.jsonl`, then
   `node --import ./tools/simulation/compare3/hooks.mjs tools/simulation/starts162/messages.mjs runs/compare/kept/NAME/round17.jsonl runs/compare/kept/NAME/round17.json ARCHIVE`
   Each row has `right`, `exact`, `destroyed`. `tools/simulation/compare3/kept.sh ARCHIVE OUT [LANES] [LIMIT]` runs questions of fact, `round17` and `before-round14` directly from `cases/context/` (set `WITH_MEASURE=1` to also run `compare3/measure.sh`).
6. Remarks and requests (80 + 80), a node told by its place (45) and deletions with an exception (16): `bash tools/simulation/compare3/probes.sh ARCHIVE OUT [LANES] [LIMIT]` runs `$CASES/remark-pairs.jsonl` via `starts162/evaluate.sh` (splitting by `group`) and `place` and `all-but-one` of `$K/probes.jsonl` via `compare3/said-wires.mjs` and `compare3/place-check.py`.
7. toolLLM (`.gguf`) needs the llama.cpp server on the GPU: only through its job kind `tools/simulation/compare3/jobs/compare3-measure.md`, and only if the brief says so.
8. **smallTalk** (separate dialogue policy): evaluate with `node tools/simulation/starts162/measure-talk.mjs --archive ARCHIVE --data HOLDOUT.jsonl --today-archive models/textVSA/weights/starts162.zip` (add `--rollout` to advance conversation state from its own predicted calls instead of gold labels), and compare full conversations with `smallTalk` off vs on via `node tools/simulation/starts162/converse-talk.mjs --smalltalk ARCHIVE --conversations CONVS.json --out OUT.json`.
9. One table in percent, one decimal, the case count in its own column, rows in the order of `release162/README.md`, the new model beside the others. Numbers of other models come from `release162/README.md`; if the tools changed since, say that they were measured with other tools.
10. Behind every number read 3 to 5 cases, failures first (the per-case files in the output folders), and say in one line each what went wrong. Exception: where a case README says "read totals only" or "independent" (`graph-requests`, `references`), read none and say so.
11. Archiving in nlu-demo (`benchmarks/webmeet/scripts/context/starts162/archive.py`) only when the brief asks.

Limits: no GPU job unless asked, one at a time; no change to code or cases; output only below `runs/compare/`; no commit. A set that fails or is skipped stays in the table as "failed" or "not measured", never left out.

Report, at most 30 lines: the settings; the table; per row the cases read and what they show; job ids; what failed or was skipped and why.
