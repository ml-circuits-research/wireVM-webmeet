# Profile43 · A learned current-answer contribution to two score arguments

## Scope

This is an experimental fit on frozen input4 networks. It learns a single embedding table for the current SOP reading and two coefficients, one for `tool.profile-observe.score` and one for `tool.profile-infer.score`. The policy still chooses the operation, axis and every other argument. The extra contribution is zero for all other slots. The module executes whatever the policy chooses. It never reads the visitor's text to decide a score.

The [training audit](profile-audit.md) explains why a refit is necessary. The input4 model has different learned score keys from the older refit100 network. The fit uses each selected parent's own keys.

## Prepared training data

CPU pworker job `gpu-d4b5a12e12c4` rebuilt the missing mirrored visitors and assembled [the frozen input manifest](profile-prepared.json). No weights were fitted during preparation.

1. [profile_input.mjs](../../../../tools/simulation/lookup41/profile_input.mjs) replayed the 4,499 turns in groups 036, 056, 076 and 100. Every step used the original syntax, recorded training calls and real editor and interview executors. It checked observations, open questions, replies and final profile state. The older groups 008 and 016 and the consensus answers already had input4 packs. The 3,029 current-answer feature sequences from the combined data reproduced the refit100 input digest.
2. [profile_prepare.py](../../../../tools/simulation/lookup41/profile_prepare.py) read all 4,270 interrupted39 turns. There were 2,118 active score targets and 2,152 turns with no score. The latter teach decisions about abstaining in the parent fit. This intervention supplies no score loss for them. The script added the primary targets from the other admitted conversationPlans38 packs. Every included row belongs to training. No evaluation session entered the preparation.
3. Each example uses one active score on the axis of the real open question. The script compared normalized utterances, complete syntax hashes and sorted current-value IDs including multiplicity. It would exclude conflicting scores. On this input there were no conflicts. Out of 11,641 offered examples, the [2,122 repeated records](profile-excluded.jsonl.gz) comprise four duplicates in the old sample and the 2,118 direct versions of interrupted answers. The interrupted versions take priority. The [9,519 retained records](profile-current.jsonl.gz) are distinct under all three comparisons.

| Active operation | 1 | 2 | 3 | 4 | 5 | Total |
|---|---:|---:|---:|---:|---:|---:|
| observe | 536 | 1,207 | 428 | 1,144 | 617 | 3,932 |
| infer | 870 | 1,241 | 863 | 1,676 | 937 | 5,587 |

All 540 combinations of operation, axis and score are present, with 7 to 63 examples per combination. The rows contain 10,154 distinct nonzero IDs in the 16,384-entry vocabulary. The compressed ledgers preserve the exact uncompressed hashes recorded in the manifest.

## Fitting and verification

Run these commands from wireVM-webmeet through pworker. Materialize the source packs using the [audit recipe](profile-audit.md). Prepare once in a new directory and reuse it for both policies. Each fit expects the source archive and its companion JSON receipt. The script refuses an existing destination.

```sh
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
code=tools/simulation/lookup41
work=/dev/shm/profile43
python -Bu "$code/profile_prepare.py" "$work"
for mode in toolVSS wireVSS
do
  python -Bu "$code/profile_refit.py" "$work" \
    "runs/mass38/${mode}-mass38-lookup-731.zip" \
    "runs/profile43/${mode}-profile43-lookup-731.zip"
done
```

[profile_refit.py](../../../../tools/simulation/lookup41/profile_refit.py) reconstructs the actual visible graph at each score decision using the standard prefix masks. It adapts the [refit objective](../../../../tools/simulation/refit.py) and [gain objective](../../../../tools/simulation/gain.py) with equal loss mass per observed axis and score inside an operation, preserving the total mass per operation. The five permitted score constants are the only competitors. It fits coefficients against the quantized table, reopens the exported archive and checks that all original tensors are unchanged. Both new tensors use the existing [browser implementation](../../../../models/common/network.mjs#L69). The experiment preserves input4 and the source acknowledgement setting.

## What the fit cannot establish

Training uses the recorded prefix up to a score decision. A successful comparison there gives no credit for reaching the decision autonomously. An improved score can still change later operations through the updated profile state. Secondary scores use the same slots even though only the asked axis contributes to this fit. The learned addition sums the current literal embeddings and loses their order. Base logits retain the existing input4 context. Synthetic scores express authored intent and are not independent measurements of a person. Assess autonomous primary direction, wrong direction, no score and inappropriate scores on neutral replies separately.
