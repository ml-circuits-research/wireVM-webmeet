# Learning to point to an object

[Design and training records](../../../tests/lineage/simulation/fit31/) · [Development panels](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/fit31/)

This offline experiment reuses the exchange policies and trains the existing numeric argument projection. Neither the policy menu nor the browser code changes. At evaluation the selected model emits the operation, arguments and STOP. The supplied operation and prefix used to construct a training comparison stay in the trainer.

## Rebuild saved candidates

Keep the four active repositories side by side. Use the recorded Python and model environment. Submit the following shell payload from the workspace through pworker in a fresh worktree. This reuses the saved learned tensors and checks the reconstructed archive digests. The destination must have no earlier outputs.

```bash
cd wireVM-webmeet
python3 -B tools/simulation/fit31/assemble.py runs/fit31 \
  models/{toolVSS,wireVSS}/weights/candidates/fit31/*.json
cp tests/lineage/simulation/fit31/*.parity.json runs/fit31/
```

## Train from the accepted simulations

Use a different fresh worktree for a new fit. Submit the following shell payload through pworker from the workspace. Keep `PYTHON` pointed at the interpreter with the model dependencies. Each prepare job and each fit job may run independently within its phase.

```bash
mkdir -p wireVM-webmeet/runs/fit31
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/fit31/overlap.py \
  wireVM-webmeet/runs/fit31/overlap.json
cd wireVM-webmeet
for context in input1 input5 input4
do
  bash tools/simulation/fit31/run.sh prepare "$context"
done
python3 -B tools/simulation/fit31/archive.py --inputs
for context in input1 input5 input4
do
  for mode in wireVSS toolVSS
  do
    bash tools/simulation/fit31/run.sh fit "$mode" "$context"
  done
done
python3 -B tools/simulation/fit31/archive.py --check
```

Preparation checks the complete input digest and excludes every parent with a normalized exact message match on the two declared drawing panels. It replays labels with the real executor. Each accepted contrast changes a single existing object argument in the last action. The fresh transaction must commit a different board. Rows with no such choice stay in the input trace and contribute no projection loss. The packed arrays in `runs/fit31/input*.npz` include all retained rows, including rows without contrasts.

The per-input JSONL files record excluded and accepted competitors. The per-candidate JSONL files list the scored slots in draw order. The paired random and contrast arms differ only in the rival used for training. Candidate JSON files hold the projection tensor, ordered coordinates, training diagnostics, and checksums binding it to the exact frozen parent and training draw. The parity check runs the JavaScript projection on training probes and verifies that the original parameter bytes are unchanged. The final check also requires the rebuilt archive to be byte-identical.
