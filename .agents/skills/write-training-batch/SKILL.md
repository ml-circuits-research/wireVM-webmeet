---
name: write-training-batch
description: Have language-model writers produce new training conversations of one or a few kinds from a brief, execute them in the real editor, check them against the evaluation cases, and record them in their batch with README.md and manifest.json. Use when a brief asks for new training data for a kind of request the models lack.
---

# Write a training batch

The coordinator gives: the batch (today `starts162`), the kinds to write and the count in the data that shows each is lacking, the round number NN, the number of calls, and the writers. If one is missing, say so and stop.

`S=/home/salboaie/work/sopworlds`, `M=$S/wireVM-webmeet`, from `$M`: `. tools/simulation/starts162/home.sh` sets `BATCH` and `CASES`; `export PWORKER_HOME=$S/.pworker-home`.

1. Read `AGENTS.md` whole ("Where data lives", "Generating training requests", the sources of wording), `$S/sop-llm-dataset/datasets/common/simulation/README.md`, `$BATCH/README.md`, `$BATCH/BRIEF.md`, the newest `$BATCH/kinds-round*.json` and the head comment of `tools/simulation/starts162/voices.py`.
2. Evaluation cases are never shown to a writer, never quoted or paraphrased in a brief, never copied into a batch. Do not open any case file while you write the brief. Lines of public corpora may serve as models of phrasing; the batch README says where they came from.
3. The brief: `$BATCH/kinds-roundNN.json`, `{"kind": [CALLS, "This file holds …"]}`, one paragraph a kind in the form of the earlier rounds: what is asked, what to declare in the operations of `BRIEF.md`, the variety wanted, the contrasts (a similar wording that asks for something else), board sizes, messages a conversation.
4. Before writing: `agy usage`, note the percents.
5. Writing, only if the brief allows the writers named, from `$M`:
   `KINDS=kinds-roundNN.json SERIES=z ROUND=NN WRITERS="gpt-6.2-sol agy" python3 tools/simulation/starts162/voices.py runs/vMM/writers FIRST COUNT 6 SEED < /dev/null`
   FIRST continues the numbering after the last `authored/conv-z*.jsonl`. Each call asks one writer for 80 conversations of one kind; at most 6 calls at once. For each it runs `check.mjs` (structure), `apart.py` (against the case folders, by program, never by you), drops a conversation that repeats five words in a row of a voice line, writes `authored/conv-zNNN.jsonl` and `briefs/roundNN-zNNN-KIND.prompt` into the batch, and prints `written, kept, messages, failed`. Run the same range with another SEED to ask again only for the calls that failed.
   Caution: do NOT spawn external `codex`, `agy`, or `claude` CLI subprocesses unless the owner explicitly authorized external writers for this batch. `voices.py` calls those CLIs directly (not through pworker's model broker) and writes into `$S/sop-llm-dataset` regardless of worktree; when explicitly authorized, wrap it in `node $S/external/Ploinky-Worker/bin/pworker.mjs job run --purpose write:roundNN --name roundNN -- …`.
6. `agy usage` after; the difference is the cost.
7. Execute in the real editor (CPU), like `data.sh` and `runs/v41/full.sh` (not in git); for `textVSA` with `syntacticChunker`, use `tools/simulation/starts162/rows-chunker.sh`:
   `WEBMEET_EXECUTION=20 SKETCH_OVERLAY=$BATCH/overlay/sketch.jsonl TELLER_OVERLAY=$BATCH/overlay/teller.jsonl node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/build.mjs FILE1,FILE2,… $BATCH/names.jsonl runs/vMM/roundNN/rows-0.jsonl 5 0 1 < /dev/null`
   (files comma-separated; 5 name versions; lane 0 of 1). It drops and counts every message whose drawing differs from the declared one; the tallies say why.
8. Manifest: `python3 tools/check-batch.py $BATCH $CASES --write`. It rewrites the manifest of CASES too: `git -C $S/nlu-demo status --short benchmarks/webmeet/cases` must stay empty, else restore that file and report. Then the same command without `--write` must end with `ok`.
9. README: one row in the table of `$BATCH/README.md` in the form of the round-25 row: files, date and hours, writers and models, why (the count), the kinds with their conversations, built examples, messages left out by the builder, "In no fit yet". Count separately: calls, conversations written, kept, messages, built examples, rejected. Do not multiply a call by its writers.
10. Read 3 to 5 kept conversations and 3 messages the builder dropped, with the reason: is the declared result what the words ask for?

Limits: write only in the batch (new files, `README.md`, `manifest.json`) and in `runs/vMM/`. Rejected raw answers stay in `runs/vMM/writers`: say so, since AGENTS.md wants failed attempts kept in the batch. No commit, no fit.

Report, at most 30 lines: the kinds and why; the brief file; writers, models, call ids; the counts of step 9 for each kind, in percent with counts; `agy usage` before and after; check-batch output; the conversations read and your verdict; what failed or was skipped.
