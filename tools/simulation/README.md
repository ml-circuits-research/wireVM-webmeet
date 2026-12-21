# Supervised conversations and sequential VSS experiments

Training data live in [datasets/common/simulation](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation). See [the split registry](../../models/splits.json) and [the author and rater ledger](https://github.com/ml-circuits-research/sop-llm-dataset/blob/main/datasets/common/simulation/manifest.json). No model performance can be inferred from a successful supervised replay.

## What the policy sees

Each decision uses the current board, the typed profile, the current utterance and the selected history. The ordinary menu includes the five profile operations. The pending question has a reference to its actual rVSS reading. Each answered exchange links the answer record to its question and user syntax. Previous text, private visitor goals, reference scores and future replies are unavailable to the policy. A source pointer for a stated observation must point to the current reply. Previous exchanges are admitted newest first as whole groups, then presented chronologically. A drawing detour does not close the question. The memory is rebuilt between turns. Within one turn the VM appends public calls and effects before asking for another decision.

## Reproduction

Run model work as registered pworker jobs from this repository on the recorded revisions. Use new output directories. Existing evidence is immutable.

* The profile-only batch has 102 complete training visitors. Run `python3 tools/simulation/audit-profile.py --check` to recount. The assembled mixed batches only test replay. The first live pilot used incomplete private goals and is excluded from training. Its exact collector is at 1a75b5b. The corrected collector verifies all 54 preassigned directions before requesting new writing. For a new pilot use `node tools/simulation/live.mjs NEW_BATCH collect`, then `node tools/simulation/live.mjs NEW_BATCH verify`. This consumes registered provider requests. Run `node tools/simulation/manifest.mjs --write` with access to pworker accounting only after a batch finishes.
* The fit needs the verified short training controls in `runs/context-train-1/rows.jsonl` and the initial wireVSS archive under `runs/context-window-1/`. See [the extension protocol](../context/README.md) and the archived [initial and fitted controls](../../models/wireVSS/weights/candidates/context-v1/). The original toolVSS parent comes from the active release registry.
* Run `python -Bu tools/simulation/fit.py runs/NEW_RUN MODE full state adjacent lexical withoutKinds` separately for each strategy. The first runs were gpu-f26f5bfaa3b0 (wireVSS) and gpu-a59f9e6d14fe (toolVSS). Each arm starts from its parent, expands the same menu, replays 510 profile turns and 192 control sessions, and exports the final fifth pass with its SHA-256. No development score chooses the pass. Model archives and fit traces are under `models/MODE/weights/candidates/simulation-v1/`. Public model pointers are unchanged.
* The [visible evaluations](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context) record predictions, refusals and omitted axes. The user-facing demo is independent of the training environment.

## Conversation variants

* [Independent annotation and replay](labels/README.md) describes the two training-only annotation passes and the difference between confirmed and partial replies.
* `live.mjs live-v3 collect brief` records the exact JSON-only character pilot. `live.mjs live-v4 collect brief-transport` accepts the same JSON inside a single code fence. The upstream text remains in the author ledger. The frozen v4 collection code is at 1ff5f54.
* `live.mjs live-v5 collect story` starts with an empty board and profile. A fictional visitor opens the session before the first question. The complete author request is saved. The VM may add observations without an answer pointer on this initial turn. On later turns the scheduled visitor receives the current question produced by the tools. The visitor plans use the original project and training split, with new coherent biographies by a Codex data agent. Unspecified directions are absent. A label without a reference is quarantined in the first pass. No profile scores or writer prompts become policy features.
* Use `check` in place of `collect` before launching a new training batch and `verify` to reproduce recorded calls and states without another author. Do not collect in an existing batch directory. The script preserves incomplete sessions for audit.
