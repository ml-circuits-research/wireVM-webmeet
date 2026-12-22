# Profile 32 operation-layer intervention

The [plan](protocol.md) was committed as 461bc1f before fitting. All data already belonged to the [profile31 pilot](../profile31/). Each parent is its directions version from the same order seed. The linear layer chooses every operation including STOP, with the full action menu still available. No hard mask, argument substitution or fallback is added.

Across control, ordinary and balanced, the 205 direction replies, 241 rehearsal turns and 14 new drawing openings have 1,540 active decisions. The ordinary arm adds 42 social openings containing 84 decisions. The balanced arm weights those decisions by 1,540/84. Each run normalizes total weight before fitting. The recorded first choices on training messages are teacher-forced measurements of the unquantized operation layer. They are separate from full free-running execution on development.

* Each candidate JSON names its parent and pins the original weights, shuffles, software, losses, first-operation fit and resulting ZIP.
* [Delta archives](delta/) carry only the new operation table, its bias, manifest and tensor lengths. Their parent bytes are reconstructed using the preceding pilot's deltas and its verified interleaved-v1 base archives. The entire reconstructed ZIP must reproduce the recorded digest.
* [Local job record](jobs.json) contains pworker identifiers, commands, times and raw output. Two erroneous initial launches pointed at the earlier training script under system Python and failed on the NumPy import before any fit. The corrected launches used the registered script and the NLP environment.
* All new profiles use the earlier scoring function in `nlu-demo/benchmarks/webmeet/scripts/context/profile31/report.py`. The 24 free-running model results, the two opening-only reference traces and their controls are in `nlu-demo/benchmarks/webmeet/results/context/profile32`.

## Reproduction

Use the workspace containing the four sibling repositories. Python 3 is enough to reconstruct the models from their committed deltas and check the saved outcomes. The patch script also materializes the ZIPs in the ignored `runs/profile32` directory. Reconstruct the direction references in `runs/profile31` if rerunning the models.

```sh
python3 -B wireVM-webmeet/tools/simulation/profile32/patch32.py
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile32/recount.py --check
```

All training and inference commands below are job bodies for pworker, using clean output directories in a separate reproduction checkout. The training script requires the parent ZIPs materialized by `tools/simulation/profile31/archive.py`, the verified lexical rehearsal file described in [the simulation instructions](../../../../tools/simulation/lexical.md), NumPy and PyTorch. Use the included archives directly to avoid a new fit. The `baseline` replay checks that opening traces agree with the earlier interleaved-v1 predictions. The directions runs check all 168 previous predictions.

```sh
# To retrain in a fresh output area, use the NLP environment in pworker.
python -Bu wireVM-webmeet/tools/simulation/profile32/fit32.py toolVSS
python -Bu wireVM-webmeet/tools/simulation/profile32/fit32.py wireVSS

runner=nlu-demo/benchmarks/webmeet/scripts/context/profile32/run.mjs
for mode in toolVSS wireVSS
do
  node "$runner" "$mode" baseline directions-731 directions-732 directions-733
  for seed in 731 732 733
  do
    node "$runner" "$mode" "control-$seed" "ordinary-$seed" "balanced-$seed"
  done
done
```

Keep the original ledger and benchmark records. Every writer uses exclusive creation and refuses to replace an existing file.
