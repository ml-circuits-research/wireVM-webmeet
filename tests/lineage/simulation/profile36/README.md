# Learning from missing typed arguments

[Protocol b3d0caf](protocol.md) compares the six [profile35 world models](../profile35/) with six new domain models. The [job ledger](jobs.json) records both pworker fits and all six replays. All data is inherited from the earlier studies, with no new writer calls. The demo, executor and inference code are unchanged in this comparison.

## What changed

Each of the 289 real replies in the training set has a second copy on a blank board without a previous interview. That copy has no positive teaching trace or desired answer. [Profile35](../profile35/) discouraged closing a missing question on these copies. The new [fit](../../../../tools/simulation/profile36/fit36.py) gives a training penalty to the total probability of operations that lack a type-compatible argument for any required slot. It applies only to the first decision on a blank copy.

The [domain collector](../../../../tools/simulation/profile36/domain.mjs) checks every operation independently against the public catalog, state and current input addresses in the real training transaction. The choice marker is excluded. This matches the boundary for the model's pointer choices. STOP has no required slots and is always included. Every operation contributes to the denominator of the softmax. The loss is minus the log of the total probability on the supported set. There is no label for an individual alternative. None of the collected sets is available to the model at inference.

The [toolVSS](toolVSS-domains.json) and [wireVSS](wireVSS-domains.json) ledgers show 38 of 72 choices with compatible argument types on every blank copy. This coincides across all 289 cases. There are 71 tools plus STOP. Type compatibility alone says nothing about disabled modules, impossible values or what the visitor intended. In particular, the loss has no reason to prefer an appropriate interview question over any other type-compatible action.

All original first choices on the 289 active training worlds had legal argument candidates. No blank copy shares both message and world hashes with a positively supervised training prefix in the 1,605-turn replay. The same 14 explicit social requests and previous drawing and Knowledge data keep their prior weights. The operation and world matrices train for 40 passes with the same frozen encoder states and three paired order hashes.

## Files and reproduction

The model JSONs contain training losses, parent and corpus digests, tensor hashes and complete archive digests. The learned [operation deltas](delta/) and [world tensors](world/) reuse the [profile35 format](../profile35/). The domain sets remain training evidence only. The benchmark in nlu-demo links actual tool calls, resulting world effects, failures, first STOP choices and individual questions.

From the workspace root, first follow [profile33 setup](../profile33/) to reconstruct the six fit31 parents. Then verify the helper, archives and recorded outcomes without calling a neural model.

```sh
node --test wireVM-webmeet/tests/lineage/simulation/profile36/domain.test.mjs
python3 -B wireVM-webmeet/tools/simulation/profile36/archive36.py
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile36/compare.py --check
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile36/stability.py --check
```

For an independent neural run, submit the following job bodies through pworker in a separate checkout with fresh output directories. Use the training PyTorch environment for Python. The original data, profile34 blank and profile35 class ledgers are required for the fit.

```sh
python -Bu wireVM-webmeet/tools/simulation/profile36/fit36.py wireVSS
python -Bu wireVM-webmeet/tools/simulation/profile36/fit36.py toolVSS
for mode in toolVSS wireVSS
do
  for seed in 731 732 733
  do
    node nlu-demo/benchmarks/webmeet/scripts/context/profile36/run.mjs "$mode" "$seed" domain
  done
done
```
