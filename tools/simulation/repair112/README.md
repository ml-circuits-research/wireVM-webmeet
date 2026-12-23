# R96.4 cumulative input4 schedule

Run the following through pworker from `wireVM-webmeet`. These steps only prepare and check the schedule. Finish the R96.2 lookup experiment before fitting a model.

```sh
set -e
py="$HOME/nlp-venv/bin/python"
"$py" -B tools/simulation/repair112/schedule.py repair112
"$py" -B tools/simulation/contrasts74/coverage.py repair112
"$py" -B tools/simulation/repair112/schedule.py repair112 --check
```

`repair112` starts from the `order74` wireVSS archive. It uses all 223,984 rows of `long102` followed by the 9,144 training rows of `rectangle108`. The matched schedule is `rectangle108`. The 4,906 verified replacements in 18 packs keep their original row positions, parents, operation labels, masks and weights. Failed and deferred replays keep their original rows. The script checks the original family exclusions and the author ledger. Historical exposure to shared training topics stays recorded in the source manifests.

Only if the measured graph result warrants including the 19,531 `paths100` rows, choose `graphs112` instead. Pass `--paths-result path/to/result.json` on the first command and use `graphs112` for all three. The result must be in the workspace. Its digest records the reason for that choice. The script creates the 252,659-row `pathsrectangle112` schedule as an unfitted reference with graph packs before rectangle packs. Leave it unregistered. `stack108` also includes `clauses99`. A reference schedule alone cannot establish a measured model difference.

## Checks and training

The new receipts live in `tests/lineage/simulation/<stage>/`. The coverage pass counts each typed operation and adjacent role identity in the packs. The read-only check compares every row of `patterns.tsv.gz`, including masked and visible-control counts. Expected training counts equal `rectangle108` for the first variant. For the graph variant they equal `rectangle108 + paths100 − pairs96`, counting the shared prefix once. This inventory measures training coverage. Report drawing results against `blend86` using identical tools and separately identify any fitted matched control.

Register the chosen stage as a `history` study with its matched schedule. Use `refreshed[key].original` lengths to group only the 18 repaired packs. Keep the actual corrected inputs for training. The three epoch hashes in `history.epochs` reproduce the reference grouping with seed 731, length buckets of 48 and batches of 24. Check them during training and audit, alongside exact reference operations. Compare any available fitted control archive as well.
