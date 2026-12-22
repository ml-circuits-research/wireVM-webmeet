# Synthetic drawing requests

[Protocol](../../../tests/lineage/simulation/backward31/README.md) · [First batch](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/backward31)

The initial historical batch used the Qwen and Anthropic upstreams. All subsequent Opus work uses the installed Claude Code command in a pworker job. The [job kind](author.md) runs on the shared scheduler. Each process starts in a fresh empty work directory with no tools or inherited provider environment variables. No pworker service modification or restart is needed. Failure leaves the original packet and its result in place. The stored results are sufficient to replay verification without calling an author or a checker again.

## Verify the saved evidence

From wireVM-webmeet, the two Python commands below check stored counts and byte hashes. Submit all Node work through pworker, including the executor-only checks.

```sh
p=tools/simulation/backward31
python3 -B "$p/report.py" --check
python3 -B "$p/supplements.py" retry memory multiple --check
node "$p/generate.mjs" --check
node "$p/validate.mjs" --check
for batch in retry memory multiple
do
    WEBMEET_SUPPLEMENT="$batch" node "$p/validate.mjs" --check
done
```

## Run a subscription writing job

Use only new approved training seeds in an empty destination. The memory and multiple campaigns are already complete in the recorded dataset. The following example describes how they were produced. Run commands from the workspace with PWORKER_HOME set to the active worker home. To prepare, submit a pworker shell job with the two commands below. The second command only formats the messages. The two boards and the writer brief contain no tool labels.

```sh
export WEBMEET_SUPPLEMENT=memory
p=wireVM-webmeet/tools/simulation/backward31
node "$p/generate.mjs"
node "$p/actors.mjs" opus subscription
```

For the writing phase, keep WEBMEET_SUPPLEMENT unset in the parent of the author jobs. Submit disjoint partitions through the pworker CLI. The `claude` command runs with `--model opus` using the installed login. Neither the agent nor its output can submit another job. Check each persistent ID and do not substitute a provider on a failed partition.

```sh
p=wireVM-webmeet/tools/simulation/backward31
for lane in 0 1 2 3
do
    node external/Ploinky-Worker/bin/pworker.mjs gpu-job submit --kind author --kinds "$p" \
      --param project="$PWD" --param batch=memory --param lane="$lane" --param lanes=4
done
```

For the following steps set WEBMEET_SUPPLEMENT back to the campaign name. Run `collect.mjs` to associate every generation with its board. Run `actors.mjs sol a` once to submit the independent verification work through the registered pworker route. In parallel, submit `read.mjs` then `replay.mjs` as a pworker job. Once both have finished, submit `validate.mjs` once to write the decisions and again with `--check`. All files are exclusive writes. The retry campaign used only the original eight failed Opus batches with inherited seeds. The first batch and its hashes remain unchanged.

The timeline cohort inherits the two-edit parents of multiple. Its preparation uses `WEBMEET_SUPPLEMENT=timeline node timeline.mjs` in this directory via pworker. That command creates the neutral three-frame packets and checks the reversed order by execution. Use the same four author jobs with the timeline batch. Collection, blind verification, reading and replay proceed as above. Append `timeline` to the supplement recount command to verify its manifest.
