# Mixed interview and drawing supervision

Only the offline training pipeline imports this directory. It uses hand-annotated goals to validate candidate training traces. No release model or interface consumes these annotations. See `sop-llm-dataset/datasets/common/simulation/batches/mixed35/README.md` for the sources, physical record structure and retained failures. [The audit](../../../tests/lineage/simulation/mixed35/) reports local coverage and gaps.

## Verification from the workspace root

These commands check the static archives, targets, prefix hashes, coverage matrices and blind annotation receipts. They do not run the SOP reader or a model.

```sh
D=wireVM-webmeet/tools/simulation/mixed35
node "$D/assemble.mjs" check
node "$D/assemble-pairs.mjs" check
node "$D/assemble.mjs" check --extension
node "$D/assemble-annotation.mjs" check
for cohort in original paired extended all
do
  node "$D/coverage.mjs" check "$cohort"
done
node --test wireVM-webmeet/tests/lineage/simulation/mixed35/audit.test.mjs
```

Use pworker for the following independent executor checks. Each line can run as a separate job body. The paired check first reproduces the complete original before forking. No learned policy weights are loaded. The serialized body must match the accepted record exactly.

```sh
D=wireVM-webmeet/tools/simulation/mixed35
node "$D/contract.mjs" check
node "$D/replay.mjs" check --pairs 01 02 03 04 05 06 07 08 09 10 11 12 13 14
node "$D/replay.mjs" check --extension 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16
node "$D/replay.mjs" check --annotation 01
```

The archived commands document the original attempts in order. For a separate offline generation in a fresh workspace, a numeric first argument writes an exclusive numbered attempt. Assembly in `write` mode uses only complete trajectories and complete matched families. Executed outcomes are required. Never count an attempted instruction or a successful prefix of a rejected trajectory as accepted training output.

## Files

- [replay.mjs](replay.mjs) opens the typed executor, runs the exact SOP reading, resolves authored object identities against the evolving board and verifies that every argument is reachable. It commits each real reply to the two-speaker transcript.
- [variations.mjs](variations.mjs) lists controlled combinations of pre-authored drawing requests and confirmed responses. [annotation.mjs](annotation.mjs) checks the independent vote before any new directional label is admitted.
- [assemble.mjs](assemble.mjs), [assemble-pairs.mjs](assemble-pairs.mjs) and [assemble-annotation.mjs](assemble-annotation.mjs) check lineage and write the independent archives.
- [contract.mjs](contract.mjs) exports the active menu for offline counting. [facts.mjs](facts.mjs) extracts typed situations and actions. [coverage.mjs](coverage.mjs) counts examples and identifies gaps, and [inspect.mjs](inspect.mjs) reads those results without loading the training data.
