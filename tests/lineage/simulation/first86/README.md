# What wireVSS saw at the start of a conversation

In the [order74 training schedule](../order74/schedule.json), all 2,439 added examples with the initial blank board and no prior speech begin with `draw-node`. This includes **620 assignments asking the writer to greet the assistant and then request a drawing**. That number comes from the writing instructions. Whether every writer actually included a greeting is unknown.

| No prior speech | Rows | First call creates a node | Opens profile | Looks up a fact | Other first call |
|---|---:|---:|---:|---:|---:|
| Earlier blank starts retained in order74 | 2,337 | 779 | 1,326 | 124 | 108 |
| Added blank starts, zone F | 2,439 | 2,439 | 0 | 0 | 0 |
| All blank starts | 4,776 | 3,218 | 1,326 | 124 | 108 |
| All starts with objects or bars | 129,800 | 4,826 | 0 | 0 | 124,974 |

[Packed counts](training.json) distinguish the first decision from the entire plan. With content on the board, 116,373 first calls are searches for a diagram object. 97,196 complete plans request at least one write. The 6,601 first calls to `dialog-reply` use the [acknowledgement module](../../../../wireVMTools/misc/acknowledgement.mjs). They cannot open an interview. The 239 empty and 1,860 populated boards with an assistant message but no earlier visitor message are counted separately as `preset`. They contain 32 and 13 fact lookups respectively.

The [source breakdown](controls.json) also shows which labels can be replayed.

- [response48/entry](https://github.com/ml-circuits-research/sop-llm-dataset/tree/2db6d09292085d25c64f527cf3649320ec7b6d16/datasets/common/simulation/batches/response48) supplies 448 greeting assignments and 521 interview invitations. Both supervise `profile-ask` followed by STOP. The 87 missing IDs in `archivedNotFound` all match the [duplicate ledger](../relabel57/duplicates.json). Two earlier [quarantined families](../response48/exposure.json) stay excluded.
- [conversationPlans38](https://github.com/ml-circuits-research/sop-llm-dataset/tree/2db6d09292085d25c64f527cf3649320ec7b6d16/datasets/common/simulation/batches/conversationPlans38) contributes 301 profile openings from returns and 56 from flows. Its 118 knowledge openings moved to the four `trunk59/a/changed-*` packs. Six more come from exchanges-v1.
- The [knowledge supplement](https://github.com/ml-circuits-research/sop-llm-dataset/tree/2db6d09292085d25c64f527cf3649320ec7b6d16/datasets/knowledge/assistant/editor-capabilities-v1/knowledge) has 1,490 distinct initial questions with typed calls and expected responses. Replacing the 674 distinct literal subjects with a placeholder leaves only 14 wordings. Two questions exactly match the 118 above. A separate 229 sessions begin by storing personal information. The supplement counts describe candidates before overlap checks and replay. The [split registry](../../../../models/splits.json) excludes joint-v1.

## What could make the result look better

These are supervised labels in one training pass. They cannot measure the model's accuracy or prove the cause of the regressions in [review 86](../../../../review.md). The share of node targets among blank starts rose from 779 of 2,337 to 3,218 of 4,776. With the actual per-row scales, their summed weight is 3,870.20 against 124 for knowledge. This sum does not measure gradient contribution. The new [ordered reading](../../../../tools/simulation/contrasts74/refresh.mjs) also coincides with different data. Among blank starts only zone F receives that projection. Counting opening styles alone cannot separate the two effects.

First replay the retained greeting, invitation and knowledge controls with ordered readings. Compare with the earlier projection at fixed labels and weights. Then compare matched starts on blank and populated boards, including greetings with and without a drawing request. Keep whole families together. Apply the existing overlap exclusions and verify each new replay including the expected response. Measure unintended edits, question opening, fact retrieval and the actual factual answer separately.

## Reproduction

With the retained local training packs and NumPy, run from wireVM-webmeet.

```sh
python3 -B tools/simulation/first86/audit.py
python3 -B tools/simulation/first86/controls.py
```

The [census](../../../../tools/simulation/first86/audit.py) validates all 96 source receipts, 57 explicit pack hashes, traces, operation counts, masks and weights for 189,560 rows and 903,320 decisions. It omits 477 masked decisions. It checks the speaker order from the packed input and compares the entire encoded initial world to the interactive blank board. The [source check](../../../../tools/simulation/first86/controls.py) joins training IDs to author assignments, duplicate records and train-only supplement files. The scripts compare both JSON files byte for byte. They read no evaluation prompts and run no network or model.
