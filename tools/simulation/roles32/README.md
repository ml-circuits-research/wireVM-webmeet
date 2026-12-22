# Ordered argument training

[Registered comparisons and trace files](../../../tests/lineage/simulation/roles32/) · [Development analysis](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/roles32/)

Use the recorded environment and pworker. Keep the four repositories side by side. To train, first prepare [fit31 input 1](../fit31/) and restore the six [web31](../web31/) backward input 1 archives and matching JSON files in `wireVM-webmeet/runs/web31/`. Run these payloads in a fresh working directory from wireVM-webmeet. Submit the expanded preparation once. The grouped jobs for each seed and architecture can run independently.

```bash
python3 -Bu tools/simulation/roles32/expanded.py
for tranche in base expanded
do
  for model in toolVSS wireVSS
  do
    for seed in 731 732 733
    do
      bash tools/simulation/roles32/run.sh "$model" "$tranche" "$seed"
    done
  done
done
python3 -B tools/simulation/roles32/archive.py --check
```

The first packaging check on the base toolVSS control compared Python tuples with decoded JSON arrays. It stopped after exporting one archive. The corrected check compares the serialized manifest bytes. Both exports have the same digest. The first successful group's JavaScript input cross-check was submitted separately. Later groups run both checks inside the job.

## Reconstruct the recorded candidates

To rebuild without training, use a new worktree. Restore the corresponding web31 archives and metadata first. Then submit the following payload from wireVM-webmeet through pworker.

```bash
python3 -B tools/simulation/roles32/assemble.py runs/roles32 \
  models/{toolVSS,wireVSS}/weights/candidates/roles32/*.json
cp tests/lineage/simulation/roles32/*.parity.json runs/roles32/
```

Each recipe records the exact continued archive digest, typed menu, coordinates and learned float32 values. Assembly appends the tensor and checks its saved checksum. The web31 policy bytes remain unchanged.

## What is learned

For each supervised object argument, compare the selected object with every other candidate in the menu at that prefix. The loss adds the continued policy's own score difference to the difference in the new numeric features. The three arms use the same labelled actions and candidate IDs in the same order. Only one copy of the slot trace is kept per tranche after comparing every checksum.

The **All** arm keeps the existing pairwise VSA role similarities. **Order** adds counts and position terms for SOP values sharing an atom ID with a candidate. It includes the position in the reading, the position relative to the span of atoms shared with a world role, the direction of a reference and the interaction of positions with the existence of a prior call. Numeric coordinates distinguish input roles, candidate roles and slots. **Linked** also exposes whether the address was selected earlier within the same action or the preceding action. A fitted coefficient can increase, decrease or leave the score unchanged. Every candidate remains selectable.

Python computes the supervised features on verified prefixes. The independent JavaScript cross-check reconstructs query order, direction, candidate values and previous addresses from the real training codec. The model verifies numerical projection differences on the saved training examples. Evaluation uses the ordinary policy's own complete predictions.
