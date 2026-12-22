# Paired two-edit experiments

Read [order32](../../../tests/lineage/simulation/order32/README.md) and [order33](../../../tests/lineage/simulation/order33/README.md) before running. The executable code, grader and training settings are shared. Pass the flag `--paired` to every step for order33. First prepare the original order32 scene rows because order33 uses them as the common base. Each request is included only after the corresponding writer, checker and actual execution records have passed. The training code never reads a development utterance. The separate overlap script only supplies the exclusion list.

## Reconstruct a recorded run

From wireVM-webmeet use `python3 -B tools/simulation/order32/archive.py` to verify the recorded bytes of all 18 archives against their saved hashes. Add `--rebuild` to materialize the model ZIPs and metadata in the ignored runs directory. This needs the original exchange archives, the projection JSON and the compressed differences. No optimizer or model call is needed. The metadata records the source, schedule, used seed, input signature and underlying tensor hashes.

## Independent fit

Submit model work as pworker jobs from the workspace in a fresh checkout. The shell below shows the job payload for one architecture and one seed. Use the original exchanges-v1 input1 pack for rehearsal. The Python executable must have the training dependencies. Complete both preparation commands before starting any fit. Modes and seeds are independent. Use 731, 732 and 733 with each of toolVSS and wireVSS. Each training job produces three continuations with the same projection.

```sh
p=wireVM-webmeet/tools/simulation/order32
node "$p/order.mjs"
node "$p/order.mjs" --check
"$PYTHON" -Bu "$p/prepare.py" scene
"$PYTHON" -Bu "$p/prepare.py" request
"$PYTHON" -Bu "$p/train.py" wireVSS 731
b=nlu-demo/benchmarks/webmeet/scripts/context/order32
bash "$b/panel.sh" wireVSS 731 board
bash "$b/panel.sh" wireVSS 731 previous
```

The board and previous panels may run concurrently once the corresponding training job completes. Save the training metadata with `archive.py --save` under a fresh ledger. Compare raw command counts with `node direct.mjs --check` and paired statistics with `python3 -B summary.py --check` in the nlu-demo script directory. The operation, argument and stop scores all belong to the selected policy. No alternate executor or pattern matcher is involved.
