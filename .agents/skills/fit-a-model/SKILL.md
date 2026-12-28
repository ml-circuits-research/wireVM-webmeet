---
name: fit-a-model
description: Fit a wireVSS, toolVSS or textVSA policy of wireVM-webmeet (or a soplang-nlu model) through pworker - pack the rows, a trial of thirty steps, the fit, reading its log, cleaning up - and report the archive with its exact settings. Use when a brief asks for a new fit, a continuation or a trial.
---

# Fit a model

The coordinator gives: the model (`wireVSS`, `toolVSS`, `textVSA`), what it starts from (an archive, or `new`), the folders of rows or packs, passes, rate, seed (731 if not said), the run folder `runs/vNN` and a name. If one is missing, say so and stop.

`S=/home/salboaie/work/sopworlds`, `M=$S/wireVM-webmeet`, `P=$S/external/Ploinky-Worker/bin/pworker.mjs`, and always `export PWORKER_HOME=$S/.pworker-home`. The job kind `tools/simulation/starts162/jobs/starts162-policy.md` runs in `$M` (its `cwd` is fixed): the fit uses the code committed or present in that checkout, not your worktree. Say so if your change is not there.

1. Read `AGENTS.md` whole (sections "Whole-menu coverage", "One current model per architecture") and the latest entry in `$S/nlu-demo/benchmarks/webmeet/results/context/release162/README.md`. Write down the parent: `sha256sum PARENT.zip` must match the published hash in `release162/README.md` (or the commit/run record for an unreleased baseline); a fit from another checkpoint is a diagnostic, and the report says so.
2. Leakage check, from `$M`: `. tools/simulation/starts162/home.sh; python3 tools/check-batch.py $BATCH $S/nlu-demo/benchmarks/webmeet/cases/context` (runs across all case sets under `cases/context/`, supporting `.jsonl.gz` and skipping `sol`/`opus`). It must end with `ok`. If it fails on non-trivial overlap, no fit: report the exact line.
3. Pack (CPU; one list of words for all drawing folders):
   - `node tools/simulation/starts162/shown-words.mjs --write $M/runs/vNN/shown-words.json`
   - for each rows folder: `WEBMEET_EXECUTION=20 WEBMEET_SHOWN=$M/runs/vNN/shown-words.json tools/simulation/starts162/repack.sh ROWS runs/vNN/packs/NAME LANES [LEFT_OUT.txt]`. Check: as many `pack-*/links.npz` as `rows-*.jsonl`; count the lines of `pack-*/input4.skipped.jsonl` (refused rows).
   - **textVSA with syntacticChunker:** build rows with `tools/simulation/starts162/rows-chunker.sh`, pack with `WORDS=1` and run `~/nlp-venv/bin/python tools/simulation/starts162/textvsa.py PACK…` (one `said.npz` a pack). Pass `CHUNKER=models/textVSA/weights/chunker-i8.sc.gz` and `NAMES=0.5` when fitting.
   - **smallTalk:** pack JSONL conversations with `~/nlp-venv/bin/python tools/simulation/starts162/pack-talk.py INPUT.jsonl OUT_DIR --overwrite`. Pass `SAID_FROM=models/textVSA/weights/starts162.zip` and `HELD=0` (when holdout is already kept in a separate file, avoiding double holdout).
   - one pack folder a line in `runs/vNN/list.txt`; `: > runs/vNN/replaced.txt` if nothing was built again.
   Use `tools/simulation/starts162/build.sh` for resumable multi-lane row builds (and `FRAMES=absent` for absent rows), and `tools/simulation/starts162/pack.sh RUN SPEC LANES` to pack every folder in `SPEC` via `repack.sh` and (with `WORDS=1`) build `said.npz` for textVSA. For new rows of starts162, `tools/simulation/starts162/data.sh` builds and packs in one go and runs the check of step 2 itself.
4. Trial, `passes=0`: thirty steps, the dearest first, writes nothing. From `$M`, `< /dev/null`:
   ```
   node $P gpu-job submit --kinds tools/simulation/starts162/jobs --kind starts162-policy --name try-NAME \
     --param model=MODEL --param form=none --param wires=keys --param links=none --param order=links \
     --param out=runs/vNN/fits/try-NAME --param passes=0 --param seconds=0 --param start=PARENT_OR_new \
     --param rate=RATE --param seed=731 --param list=runs/vNN/list.txt --param replaced=runs/vNN/replaced.txt \
     --param shown=none --param layers=none --param syntax=none --param names=none \
     --param courtesy=none --param chunker=none --param said=none --param held=none
   ```
   (prefer `tools/simulation/starts162/fit.sh RUN MODEL NAME 0 0 LIST RATE [START]` with env `CHUNKER=`, `NAMES=`, `SAID_FROM=`, `HELD=`, `COURTESY=`; set `DRY=1` to print the command without submitting). Keep the `gpu-…` id. Log and exit code: `$S/.pworker-home/logs/gpu-jobs/ID-0-starts162-policy.log` and `.exit`. Pass: exit 0, a line `{'passes': 1, 'step': 30, …}`, `peakGiB`, and `notMetInThirtySteps` read. `node $P gpu-job plan …` with the same arguments is a dry run.
5. The fit: the same call with `--param passes=N --param out=runs/vNN/fits/NAME`, after the trial passed. `node $P wait ID --timeout SECONDS` blocks until it ends; `node $P gpu-job show ID` shows its state. Each pass prints `{'passes': k, 'step', 'trained': [right, of], 'otherNames': [...], 'unseen': [right, of]}` and writes `runs/vNN/fits/NAME-passk.zip`; at the end `NAME-wrong.json` lists trained rows still wrong.
6. Memory. One GPU job at a time, only through pworker. The kind caps PyTorch at `SOP_GPU_MEM_FRACTION` 0.38 (never above 0.4). Below 15 GB available the watchdog (`soplang-nlu/tools/memory-watchdog.sh`) or pworker's memory ladder stops the newest job: report it, do not resubmit larger. Never stop a job or program you did not start.
7. soplang-nlu models: their kinds are in `soplang-nlu/workflows/jobs` (pworker's default kinds folder), e.g. `node $P gpu-job submit --kind syntactic-chunk-train --param …`; read the kind file for its parameters. `soplang-nlu/tools/gpu-run.sh` is the launcher inside such kinds, not a way around pworker.
8. After: `sha256sum` of the final archive; hand it to the skill `measure-a-model`. Delete what you created and nobody needs: trial outputs and the `-passk.zip` that are not the deliverable, once their comparison is done. Packs stay while the coordinator may reuse them. Nothing of `runs/` goes into git; `models/review/candidate.zip` is only replaced when the coordinator asks.

Report, at most 25 lines: parent and its hash; batches and pack folders (rows, refused); every setting of the job; trial and fit ids; per pass trained, other names, unseen in percent with counts; seconds and peakGiB; the archive and its hash; what you deleted; what failed or was skipped.
