# Can a model tell whether a question exists?

The [registered comparison](protocol.md) at 2f222cf uses the same six fit31 parents, mixed training replay, input and training order as [profile33](../profile33/). All neural work ran through pworker. The [job ledger](jobs.json) has the commands and output of both fits and twelve replays. This study makes no public model change.

## What varies

The [blank replay](../../../../tools/simulation/profile34/blank.mjs) takes the exact SOP readings of the 289 approved training replies and encodes them on a blank board with no interview. It does not generate an expected answer. The two blank ledgers give all message hashes, original keys, the first decision position digest and the frozen state digest. The ordinary [profile33 replay](../profile33/) still contains each original question and the real world it created.

The [fit](../../../../tools/simulation/profile34/fit34.py) updates the entire shared operation layer including STOP on all 1,605 turns with the same order and schedule. The 28 greetings and stories carry zero weight. Each of the 14 explicitly requested interviews gets a weight of 289/42. The remaining turns keep their original weights. The request arm ignores the blank copies. The partial arm additionally penalizes an action requiring a prior question on the blank copies. This changes training only. No preferred alternative is assigned. Every operation is available in both worlds during inference.

The model JSONs pin the parent, order, replay, blank evidence, losses, operation deltas and output hashes. The initial and final first choices in these files are training diagnostics before quantization. See the separate profile34 benchmark in nlu-demo for the actual quantized policy decisions, including rejections. These are development results.

## Reproduce

From the workspace root, follow [profile33 setup](../profile33/) to materialize the six fit31 parents. Then reconstruct every output and verify the saved development counts without running a neural model.

```sh
python3 -B wireVM-webmeet/tools/simulation/profile34/patch34.py
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile34/compare.py --check
```

The [patches](delta/) contain only the operation bias and matrix. The reconstruction checks every parent and the final archive bytes. Use fresh output directories in a separate working copy for new experiments. Submit these job bodies through pworker, using the original PyTorch environment for training.

```sh
python -Bu wireVM-webmeet/tools/simulation/profile34/fit34.py wireVSS
python -Bu wireVM-webmeet/tools/simulation/profile34/fit34.py toolVSS
for mode in toolVSS wireVSS
do
  for seed in 731 732 733
  do
    node nlu-demo/benchmarks/webmeet/scripts/context/profile34/run.mjs "$mode" "$seed" request partial
  done
done
```
