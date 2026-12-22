# Combining inspection supervision and argument training

Visible development protocol frozen on 22 December 2026 before training any combination. Preliminary [fit31](../fit31/) and [references32](../references32/) results motivated this experiment. The existing reference pairs and earlier results are seen. The new comparison is exploratory. There is no fresh held-out test here.

## Fixed factors

Use both toolVSS and wireVSS. For each seed 731, 732 and 733 start with both matched references32 input4 policies, including their original frozen rehearsal schedules. Follow taught the final edit twice. Full taught the preceding inspection once and the edit once. Both use the verified previous request and committed reply in the edit context. Retain the corresponding references32 runs without argument training as the controls.

For each of the 12 parents fit two projections on the unchanged original fit31 input4 pack. The cases, visible exclusions, draw by parent, bootstrap seed, multiset of numeric query roles, objective and optimizer remain exactly those of fit31. Compare a uniform rival against the highest scoring legal conflicting rival of each specific parent. Recompute scores and rivals with the current parent. Keep all parent parameters frozen. Append only the learned projection tensor. Use no additional features for order, prior pointers or new roles. Verify each candidate against the frozen source bytes and JavaScript projection probes before grading.

This is 24 projected policies, all reported. The training pack uses the original 846 rows. It includes the original 23 history pairs a second time for argument training. It does not include the 204 supplemental pairs in that stage. They influence the preceding fit. No benchmark score selects a seed, projection, parent or epoch.

## Evaluation

Use the unchanged [references31 cases and grader](../../../../nlu-demo/benchmarks/webmeet/cases/context/references31/). Report the number of prepared pairs with both branches correct out of 32, then own-history pairs out of 24 with all preceding turns correct. Include setup, final effects, invariance and selection controls separately. Rank the cells by mean prepared-pair count within each architecture, preserving ties and per-seed results. Report paired wins, losses and descriptive intervals comparing each projection against its own unprojected parent, hard against uniform and full against follow at fixed projection. Keep family-specific failures. Also count first inspection selection, exact replies and spurious inspection on count and selection prompts as diagnostics. No aggregate score.

Every training, reader, parity and evaluation job runs through pworker. Preserve job records, training draws, full raw calls, weight digests, reversible deltas and all failures.

## Reviewer quick start

Use the sibling checkouts from their common workspace root. This restores the recorded weight bytes, including the learned argument tensor, and checks the exact SHA-256 before writing. It uses only the Python standard library. There is no GPU, package installation, training, model execution or external download. Existing matching files are checked in place. A different file causes a failure.

```sh
python3 -I -S -B wireVM-webmeet/tools/simulation/references33/restore.py wireVSS full contrast 731
node nlu-demo/benchmarks/webmeet/scripts/context/build-review.mjs wireVSS references33-input4-full-contrast-731 review-ref33-wire-731
```

The expected ZIP digest is `1b4c1d882135af3cc80342e1704f0cb89e3b74ee54dea34955213e105dc6962f`. The separate static tree is written under `wireVM-webmeet/runs/review/review-ref33-wire-731/docs/`. Choose an unused output name when repeating the build. No public release asset is replaced.

For another reviewed model, pass one of `toolVSS` and `wireVSS`, then `full` or `follow`, then `contrast` or `random`, then 731, 732 or 733. Match the same selections in the build choice `references33-input4-ALLOCATION-PROJECTION-SEED`. Restore all 24 candidates at once with the following command.

```sh
python3 -I -S -B wireVM-webmeet/tools/simulation/references33/restore.py --all
```

## Reproduction

Keep the sibling repositories side by side. To verify the saved study without retraining or running inference, use the Python environment from the fit31 jobs and run the first command below. It reconstructs the original parents and all projected ZIPs in memory, checks the checksums and compares training draws. The last two commands materialize the actual archives when needed.

```sh
python3 -B wireVM-webmeet/tools/simulation/references33/verify.py
python3 -B wireVM-webmeet/tools/simulation/references32/delta.py
python3 -B wireVM-webmeet/tools/simulation/references33/projection.py --rebuild
```

For new training, keep the existing results intact in their own checkout. Prepare the original [fit31 input4 pack](../fit31/README.md), original fit31 projection metadata, and the matched references32 parents. In a fresh workspace submit each assignment through pworker, with PYTHON pointing at the training interpreter. The code points the original trainer and archive reader at the chosen references32 parent in a separate process. The parent ZIP is linked under `runs/references33/parents` next to its checked metadata. The original fit31 and references32 archives stay untouched.

```sh
for mode in toolVSS wireVSS; do
  for arm in follow full; do
    for seed in 731 732 733; do
      bash wireVM-webmeet/tools/simulation/references33/run.sh "$mode" "$arm" "$seed"
    done
  done
done
python3 -B wireVM-webmeet/tools/simulation/references33/verify.py --archive
```

Each job fits and checks both projections before the unchanged references31 recorder runs. The archive stores the learned projection coordinates and tensor, the training rows by draw, Python-to-JavaScript checks and timing. Pworker IDs link these files to [the history report](../../../../nlu-demo/benchmarks/webmeet/results/context/references33/). The 300-board regression check has separate jobs.
