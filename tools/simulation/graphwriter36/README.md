# Fixed training graph audit

The archive is in `sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/graphwriter36/`. This is a historical fixed-label training proposal for audit only. Do not include it in an evaluation or use it to clear a fit. No model accuracy is reported.

[spec.mjs](spec.mjs) takes the 110 weakly connected directed types from the [complete census](../../../tests/lineage/simulation/topology36/classes.jsonl). [Topics and labels](topics.tsv) were authored before writing. The blank board, labeled directed edges, node insertion order and typed operations are fixed across the five variants of each plan. Messages differ in voice and order of presentation. Each packet has at most one sibling from any family. The writer receives a structured graph and a situation. The [blind reader](blind.mjs) gets only the anonymous English request. Both use separate Claude Code sessions through pworker and the same Opus model family.

[Replay](replay.mjs) uses the actual SOP reader, the unweighted input4 runtime, legal pointer addresses through STOP, the transactional executor and committed reply. [Admission](admit.mjs) requires a matching directed graph including label spelling, no additional requested effect, a complete replay and a distinct request. The duplicate check removes punctuation for hashing only. The [extra attempts](topup.mjs) cover only missing slots and stop at ten total attempts per family. After three rejections involving placement on the final plan, round four made the existing ban on layout instructions explicit. The earlier failures and every blind verdict remain intact.

[Assembly](assemble.mjs) checks exact sibling states and programs. [The independent count](canonical.mjs) re-enumerates all permutations of the final board's node identities. [Variation](variation.mjs) removes string values from SOP slots as in profile31 and measures the recurrence of node names in stored order.

## Reproduce

From the workspace root, recheck the stored archives without model inference or a new subscription request.

```sh
G=wireVM-webmeet/tools/simulation/graphwriter36
node "$G/spec.mjs" --check
for r in 0 1 2 3 4
do
  if [ "$r" -gt 0 ]
  then
    node "$G/topup.mjs" "$r" --check
  fi
  node "$G/blind.mjs" "$r" --check
  node "$G/admit.mjs" "$r" --check
done
node "$G/assemble.mjs" 4 --check
node "$G/canonical.mjs" 4 --check
node "$G/variation.mjs" 4 --check
```

Submit the following job body through pworker for an independent execution check.

```sh
for r in 0 1 2 3 4
do
  node wireVM-webmeet/tools/simulation/graphwriter36/replay.mjs "$r" --check
done
```

The stored `jobs.json` gives each command, pworker identifier, start, end and result. Stack traces on rejected attempts include the original checkout path.
