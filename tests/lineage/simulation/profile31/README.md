# Profile 31 experiment ledger

[Visitor design](protocol.md) and [training plan](fit-plan.md) were frozen in 4d27760. This experiment changes no public loader, tool or checkpoint. The 71-operation research parents are the interleaved-v1 sum and copied archives in this repository. All model use ran through pworker.

## Files

* The 14 training voices and all writer and blind-reader jobs for them are in `sop-llm-dataset/datasets/common/simulation/batches/profile31`. Six other voices and their jobs are in `nlu-demo/benchmarks/webmeet/cases/context/profile31`. Keep all fragments and retries of one voice together. The blind readings concern labels only. Neither reader sees policy output.
* The two `*-packed.json` files record every training item, rejection, typed teaching plan, executor response and labelled decisions. They pin the rehearsal sample and syntax. Training targets are used only in offline replay. The development policy chooses every call, pointer and STOP.
* Each fit has a JSON record and a [binary delta](delta/). Its metadata gives the schedule digest, parent, selected rows, trainable features, loss history, software version, duration and weight digest. The delta includes the quantized replacement for three tensors. Its other bytes come from the corresponding unmodified parent. Loss uses all scheduled decisions as denominator. Arms with zero-weight rows do not have comparable absolute losses.
* [Pworker jobs](jobs.json) includes the local model jobs, elapsed times, returned logs and exit codes. Initial training attempts stopped before fitting. System Python lacked NumPy. The next replay tried finishing an already completed transaction. The successful worker lets the existing translator validate and finish the pair once. Neither issue changed the selected data or the training protocol.
* The full calls, observations and results are in `nlu-demo/benchmarks/webmeet/results/context/profile31`. See [the scripts](../../../../tools/simulation/profile31/) for dependencies and instructions.

## Verify offline

From the parent of the four repositories, these checks require Python 3 and Node 22. The archive verifier recovers each ZIP in memory and checks its full byte digest, including compression.

```sh
scripts=wireVM-webmeet/tools/simulation/profile31
for split in train development
do
  node "$scripts/replies.mjs" "$split" --check
  node "$scripts/labels.mjs" "$split" --check
done
python3 -B "$scripts/parity.py"
python3 -B nlu-demo/benchmarks/webmeet/scripts/context/profile31/report.py --check
```

To materialize all 24 candidates in `wireVM-webmeet/runs/profile31`, run `python3 -B wireVM-webmeet/tools/simulation/profile31/archive.py`. The group variant requires its declared feature loader. Without it the same ZIP would receive different inputs.
