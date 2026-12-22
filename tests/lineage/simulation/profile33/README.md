# Profile 33 fixed multi-domain mix

Read the [registered comparison](protocol.md), committed at 16a6b3a. The training and validation commands all ran through pworker. The public system is unchanged. This experiment reuses already seen development inputs.

## Inputs

The six starting checkpoints come from [the fit31 comparison](../fit31/) in this repository. Each checkpoint combines an exchanges-v1 input1 policy with its learned pointer binding. Input1 presents the actual world and the current request. It omits the older transcript. In this setting a reply gets the real prior question in its world. The two operation layers at each order start from exactly the same model. Within an architecture, the three parents have identical operation logits and frozen recurrent states but distinct binding weights. Binding changes only argument scores. Reusing these hidden states cannot change the operation selected by the frozen parent.

The [encoder](../../../../tools/simulation/profile33/encode33.mjs) reconstructs real training transactions. It checks the profile responses, previous drawing steps and exact final scenes, then compares the Knowledge replies. Both replay ledgers have the same hash. Each row stores message and syntax hashes, category, input and output world digests, labelled calls digest and reply digest. The supervised mix has 1,605 turns.

| Training source | Turns | Role |
| --- | ---: | --- |
| `sop-llm-dataset/datasets/common/simulation/batches/backward31/accepted.jsonl` | 846 | Actual board edits with a goal verified before training. Inherited [overlap lock](../fit31/overlap.json). |
| [Profile 31](../profile31/) | 345 | 205 confirmed directions, 84 absences, 14 named drawing openings and 42 social starts. Alternative replies stay separate. |
| [Lexical sample](../../../../tools/simulation/lexical.md) | 241 | The same 128 whole training sessions as profile31, including context turns in the replay. |
| Knowledge supplement | 173 | 128 additional whole training sessions, excluding reserved operations and existing sampled session IDs. |

Current messages have zero exact matches to the 683 development messages. This comparison does not rule out familiar templates, questions or older parent exposure. Only the 42 social starts change training weight across the arms. The control assigns them zero weight. The retained-domain term compares predicted operation probabilities against the frozen parent's full distribution on the 846 edits, 14 drawing starts, 241 rehearsal turns and 173 extra Knowledge turns.

## Files and verification

* [Job ledger](jobs.json) gives the pworker identifiers, commands, times, exit codes and returned logs.
* The candidate JSONs pin code, sources, order, weights and byte hashes. They also include first-operation fits before quantization and weighted losses. These are training statistics. The policy is evaluated separately under its own decisions.
* [Delta ZIPs](delta/) each contain only the operation weight and bias. The [reconstruction script](../../../../tools/simulation/profile33/delta33.py) verifies the unchanged parent including its binding tensor. It recovers each full archive in memory and checks its digest before making it available in `runs/profile33`.

Run the saved benchmark recount from the parent of the sibling repositories without any model calls.

```sh
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile33/compare.py --check
```

To reconstruct for a separate reproduction, first materialize the six fit31 parents in a fresh directory under `wireVM-webmeet`. A current workspace may already contain these files. The fit31 assembly needs NumPy. The second script can run with standard Python.

```sh
cd wireVM-webmeet
python -B tools/simulation/fit31/assemble.py runs/fit31 models/*/weights/candidates/fit31/*-input1-contrast-*.json
python3 -B tools/simulation/profile33/delta33.py
```

The training script requires the stored lexical rehearsal sample and the original Python environment with PyTorch. Run any fits or evaluations as pworker jobs in a separate checkout with fresh output directories. Replaying archived candidates needs no training. These examples are job bodies from the workspace root.

```sh
python -Bu wireVM-webmeet/tools/simulation/profile33/fit33.py wireVSS
python -Bu wireVM-webmeet/tools/simulation/profile33/fit33.py toolVSS
for mode in toolVSS wireVSS
do
  for seed in 731 732 733
  do
    node nlu-demo/benchmarks/webmeet/scripts/context/profile33/run.mjs "$mode" "$seed" parent control joint
  done
done
```
