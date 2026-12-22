# One query per reference

The policy decides whether to call [draw-find](../../../wireVMTools/diagram/lookup.mjs) and chooses one existing vm.value pointer. A description can include a name, one or several properties, an ordinal, a side, or a relation to another object. A reference to the selection needs a real focus. A position is measured on the current board. The operation returns candidates and evidence with the current revision. Only the policy can ask a question, select an object, change the board or stop. A successful lookup never proves that the next action is correct.

## Data and provenance

[Allocation](../../../models/splits.json) · [Training records](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/lookup41) · [All receipts and visible diagnostics](../../../tests/lineage/simulation/lookup41)

| Cohort | Original boards or control messages | Replayed utterances | Accepted for training |
|---|---:|---:|---:|
| One action or clarification | 5,104 | 15,312 | 12,371 |
| Independent actions | 2,400 | 7,200 | 6,026 |
| Relative references, including independent actions | 7,584 | 22,752 | 11,176 |
| Named remarks and questions | 5,896 | 5,896 | 5,863 |
| Similar names exchanged across boards | 2,858 | 14,290 | 12,626 |

The first three groups use two deterministic variants and one free paraphrase per board by Claude Code Opus through pworker on the subscription. The neighbours group uses five deterministic variants. The generator has eight forms available. The remark and inspection pairs use the same scene and name. Boards for the controls are also present in the first group. The 65,450 attempts produced 48,062 distinct accepted training rows, including 9,360 from Opus. These are single messages on prepared boards. They do not amount to 48,062 independent conversations or 48,062 human instructions.

For every attempt [replay.mjs](replay.mjs) runs the real rVSS reader, checks the typed SOP value for each required reference and checks all lookup statuses and object sets. It executes the complete program through the real executor, then checks scene and focus against the assigned effects replayed without searches. The assistant's actual reply is read back into SOP. Errors remain in the archives. This checks consistency with the assigned plan. It cannot establish equivalence of every paraphrase to the plan. The highest loss came from the relative group, where 10,662 attempts lacked at least one complete description pointer. Unknowns stay in the rejection counts.

The [admitted label audit](../../../tests/lineage/simulation/lookup41/labels-admitted.json) counts each board with an accepted utterance once, leaving out duplicate controls. It reports 81,002 distinct spellings, 16,156 different named targets and 4,821 close pairs between a target and a distractor. Some systematic differences between the label styles remain. The [transfer test](../../../tests/lineage/simulation/lookup41/transfer.md) separately checks changes in names and storage order. The [56 queries](../../../tests/lineage/simulation/lookup41/cases.md) check vocabulary extension while holding weights and the first decision fixed. Both panels are visible development material.

## Reproduction

Use registered pworker jobs for every model, training and executor invocation. From wireVM-webmeet run the following in the training Python environment. Create a fresh WORK directory in temporary storage. Keep the original reports and use separate clean working directories for reruns. The saved compressed receipts include SOP, actual replies and errors. The corresponding board, focus and intended calls are in the input archive at the origin ID.

1. Run node tools/simulation/product38/snapshot.mjs --check, python -B tools/simulation/product38/inventory.py --check and node tools/simulation/lookup41/menu.mjs. The sole registry change relative to product38 is the explicit acknowledgement choice. Other general conversation replies remain disabled. Use the same joint input4 packs as [names](../mass38/README.md). Materialize [interrupted39](../interrupted39) under runs/interrupted39.
2. Reuse the saved author packets and record hashes. To reproduce the offline executor readings in a fresh WORK, run node tools/simulation/lookup41/replay.mjs SOURCE VARIATION WORK LANE LANES for each integer LANE starting at zero below LANES. For plans, compound and relative, use 0-1 and opus separately. For controls use 0. For neighbours use 0-1-2-3-4. Lane assignment only partitions computation.
3. Run python -B tools/simulation/lookup41/prepare.py SOURCE VARIATIONS 3 WORK --restore for each source. Here VARIATIONS is 0-1,opus for the first three, 0 for controls and 0-1-2-3-4 for neighbours. Omit --restore to check fresh replay against the saved archives. Each accepted row is checked again while making tensors. The five reports include rejected and duplicate counts. Run python -B tools/simulation/lookup41/schedule.py to verify the actual packs, parent assignment, labels, menu and exact-text overlap.
4. Launch [lookup](../mass38/pworker/lookup.md) once for each architecture. Both use the names checkpoint, all its original packs, interrupted39 and all five additions above. Older replay tensors retain the original nominal projection. New lookup tensors include linked nominal values and per-match basis fields. Directional loss is balanced within the two profile score slots. The output archives record coefficients and per-epoch schedule hashes. Run python -B tools/simulation/mass38/report.py lookup for coverage of every typed signature and consecutive pair.
5. Run node tools/simulation/lookup41/evaluate.mjs MODE STAGE SUITE for each architecture and each of cases and transfer. Both the names and lookup evaluations here use the same new executor, linked values and limited acknowledgement registry. The earlier historical panels preserved in nlu-demo used the executor of their date. Record new runs through the [public benchmark scripts](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/mass38). Run python -B tools/simulation/lookup41/results.py STAGE to list unrequested edits. A rejected request cannot pass as a successful acknowledgement.

Every new fit in this series uses one seed. The models see the same templates repeatedly. Case authors and training data authors have access to the general operation vocabulary. No single measured change isolates the effect of name diversity from more training, new outcomes, or changes in the profile supervision.
