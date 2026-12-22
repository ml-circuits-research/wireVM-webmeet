# Supervised direction pointer

[Protocol 8e692b9](protocol.md) asks what changes when we teach the numeric score argument instead of changing which operation the policy chooses. Six fits start from the [profile36](../profile36/) input1 archives. All original tensors and metadata, including the learned binding and world projection, remain in each policy. Only the existing pointer-mode current-value and gain tensors are added. Neither inference code nor the public demo changes.

## Training evidence

The training [encoder](../../../../tools/simulation/profile37/encode.mjs) replays the 205 approved directional cases of [profile31](../profile31/). There are 103 low and 102 high replies. It checks the exact real prior question, executable teaching trace, answer, committed observation and final response. The [toolVSS](toolVSS-teaching.json) and [wireVSS](wireVSS-teaching.json) ledgers store the request key, current SOP value IDs, prior world digest, translated pointer and original target hashes, label, and the already learned binding offset for each of the five candidates by parent seed.

The old profile31 packed positions came from a different observation layout. The first precheck tried to compare them directly with input1 and failed. We now validate the old positions on an independent original-layout replay. On the actual input1 parent, the encoder obtains fresh positions for the same calls and verifies message, world, reading and effects. All 205 full target sequence digests differ between the layouts. None of the old addresses is substituted into a new model.

The [fit](../../../../tools/simulation/profile37/fit37.py) holds the original VSS keys fixed. Each request supplies the same numeric SOP value IDs consumed by the deployed network architecture. The projection sums the learned rows for those IDs, then adds that vector to the argument query with a gain indexed by argument role. The loss uses the total probability of values 1 and 2 for low answers and values 4 and 5 for high answers. All five scores compete. This learns a direction with no exact intensity label.

After 40 passes, a separate optimization fits gains for all roles, starting at zero. Only one role received supervision in these transactions, the score argument to the inference operation. Its index is 273 in this catalog. Other roles retain zero gain. No role selection rule was added to inference. The current reading projection is shared, but this intervention cannot teach which axis to select, when to abstain or what to ask.

## Numerical checks

The six JSON summaries include the role counts, learned gains, optimizer losses, teacher-forced training logits and archive hashes. The [deltas](delta/) are the two learned tensors only. [Reconstruction](../../../../tools/simulation/profile37/archive37.py) checks every parent byte, inherited tensor definition, delta and restored digest.

A separate [numeric check](../../../../tools/simulation/profile37/parity.mjs) uses the first accepted training reply in each group and direction. It compares the five predicted scores on the same approved teaching prefix in Python and the quantized JavaScript network. All 96 top choices agreed. The maximum absolute logit difference was below 0.000025. See [toolVSS](toolVSS-parity.json), [wireVSS](wireVSS-parity.json) and [the parity job](parity-jobs.json). This is an implementation check. The development runs use each model's own operation choices and prefixes.

The main [pworker ledger](jobs.json) preserves the failed precheck, both initial fits that failed during import, the two successful fits and six real replays. [Precheck](precheck.patch) and [import](import.patch) patches document the corrections. The second issue was a Python name collision between the profile31 trainer and the model factory. Both fixes preceded any gradient updates.

## Reproduce

After reconstructing the six profile36 archives, run these checks at the workspace root. The Python scripts need only the recorded artifacts to restore candidates and recount the development traces.

```sh
python3 -B wireVM-webmeet/tools/simulation/profile37/archive37.py
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile37/compare.py --check
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile37/matched.py --check
```

For independent neural runs, use fresh output directories in a separate checkout. Submit these job bodies through pworker and use the original PyTorch environment for training.

```sh
python -Bu wireVM-webmeet/tools/simulation/profile37/fit37.py wireVSS
python -Bu wireVM-webmeet/tools/simulation/profile37/fit37.py toolVSS
node wireVM-webmeet/tools/simulation/profile37/parity.mjs
for mode in toolVSS wireVSS
do
  for seed in 731 732 733
  do
    node nlu-demo/benchmarks/webmeet/scripts/context/profile37/run.mjs "$mode" "$seed" pointer
  done
done
```
