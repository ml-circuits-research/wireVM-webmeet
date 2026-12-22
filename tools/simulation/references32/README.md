# Do we need to teach the preceding inspection too?

Development protocol fixed before fitting, on 22 December 2026. The earlier [training audit](../../../../nlu-demo/benchmarks/webmeet/results/context/references31/training-audit/) motivated the study. It showed that the prior trained policies seldom reproduced the inspection used for context. The reference cases and previous scores are visible. This study cannot establish performance on a fresh evaluation set.

## Data and exclusion

- Use all complete, verified pairs in `sop-llm-dataset/datasets/common/simulation/batches/backward31/{,subscription/retry/,subscription/memory/}accepted.jsonl`, in that order. Use the recorded verified English and syntax. Require the matching accepted verification, both distinct histories, same current scene and request, distinct final effects, exactly one preceding inspection and one follow-up edit per branch. Abort on invalid evidence or disagreement with executor replay. No extra generation.
- Independently repeat the normalization and exact overlap check from `../backward31/validate.mjs` on both prior and current messages against the 300 clutter requests and all last messages, setup requests and detours of references31. Reject a whole pair if either branch overlaps. Retain repeated final strings on different histories or boards and count duplicates, including duplicates of whole trajectories. Use no variants of the evaluation cases.
- Reconstruct the first request, calls, real reply and resulting session using input4. Re-read the committed English reply with the pinned soplang-nlu reader. Check that the final request sees the preceding user and assistant in order. Require both turns to produce the recorded calls' observable result and exact recorded scene. These are checked training labels. Only the model chooses actions in scored turns.

## Matched intervention

Start each arm from the unchanged input4 exchange parent (`sum` for toolVSS and `copied` for wireVSS), once per architecture and seed 731, 732, 733. Input4 means world, chronological requests and replies, then current request. The same model and tool menu are used throughout.

| Arm | First matched slot | Second matched slot |
| --- | --- | --- |
| follow | Edit from verified history | Edit from verified history again |
| full | Previous inspection | Edit from verified history |

Each branch supplies two labels plus two STOP labels per pass. The control repeats a follow-up to match total choices and updates. It sees more follow-up labels, so this measures allocation of a fixed teaching budget. Both arms use the same stored teacher history for the edit. There is no training on model mistakes here. Both include one identical rehearsal row per new slot, sampled from fully supervised exchange examples without replacement per pass. Use three passes, batch size 12, paired batch order, AdamW at 0.00015, gradient norm cap 1, fixed word and lexical tables, unchanged operation and argument losses as in web31. Export the final epoch only. No arm selection, early stopping or evaluation feedback.

## Evaluation

Use the unchanged [references31 protocol](../../../../nlu-demo/benchmarks/webmeet/cases/context/references31/README.md), recorder, effects grader and cases only. Main outcome remains both branches correct on 32 prepared history pairs. Report the 24 own-history pairs separately, including setup success by branch, the final effect and complete success. Also report the two controls of eight pairs each, family counts, and wins/losses against the follow arm and the unchanged parent. Use the same descriptive paired intervals as references31. Keep all seeds, traces and failures. These cases include answer-only and count detour histories outside this training distribution. Report effects only on this visible panel. No changes to the public demo.

Model training, replay, reader use and evaluation run through pworker. Record job IDs, input hashes, schedules, weights, exact reconstruction files and raw outcomes.

## Reproduction

Run from the common workspace root. Reconstruct the input4 exchange rehearsal pack under `wireVM-webmeet/runs/exchanges-v1/` first. A fresh fit writes exclusively to new paths, so keep published results intact in their own checkout. Launch preparation and then each pair in registered pworker jobs with the Python environment used for web31.

```sh
s=wireVM-webmeet/tools/simulation/references32
bash "$s/run.sh" prepare
for mode in toolVSS wireVSS; do
  for seed in 731 732 733; do
    bash "$s/run.sh" pair "$mode" "$seed"
  done
done
python3 -B "$s/verify.py" --archive
```

For the archived fits, the following checks need only the stored logs and deltas. The verifier reconstructs every archive in memory and checks its SHA-256 digest. Run `delta.py` to materialize the exact ZIPs in the local runs directory when needed. The inference traces and first-turn counts live with the [benchmark report](../../../../nlu-demo/benchmarks/webmeet/results/context/references32/).

```sh
python3 -B wireVM-webmeet/tools/simulation/references32/verify.py
s=nlu-demo/benchmarks/webmeet/scripts/context
node "$s/references31/score.mjs" --check {toolVSS,wireVSS}-input4-references32-{follow,full}-{731,732,733}
python3 -B "$s/references32/summarize32.py" --check
python3 -B "$s/references32/first-turn.py" --check
```
