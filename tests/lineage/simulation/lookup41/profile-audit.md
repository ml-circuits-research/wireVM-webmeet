# R43.2 · Profile labels and learned argument comparison

Both mass38-pairs candidates used the same schedule. These are supervised **call counts** from the packed gold arrays. No prediction or development example enters the count. A reply can contribute several scores. Scores 1 and 2 point to the low pole, 3 is the midpoint and 4 and 5 point to the high pole. A reply without a score contributes zero score labels.

| Per pass | 1 | 2 | 3 | 4 | 5 | Low | High |
|---|---:|---:|---:|---:|---:|---:|---:|
| pairs · observe on asked axis | 459 | 681 | 428 | 680 | 489 | 1,140 | 1,169 |
| pairs · infer on asked axis | 860 | 943 | 863 | 1,086 | 897 | 1,803 | 1,983 |
| pairs · observe on other axes | 2 | 68 | 3 | 383 | 25 | 70 | 408 |
| pairs · infer on other axes | 511 | 627 | 510 | 1,515 | 491 | 1,138 | 2,006 |
| **pairs · all observe** | **461** | **749** | **431** | **1,063** | **514** | **1,210** | **1,577** |
| **pairs · all infer** | **1,371** | **1,570** | **1,373** | **2,601** | **1,388** | **2,941** | **3,989** |
| interrupted39 · observe | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| interrupted39 · infer on asked axis | 422 | 425 | 424 | 421 | 426 | 847 | 847 |

Within one pairs pass the asked axis gets 3,152 high and 2,943 low labels. Other axes get 2,414 high and 1,208 low. Of the total excess of 1,415 high labels, 1,394 come from exchanges-v1. The other sources together supply 3,615 high and 3,594 low. This skew does not establish the cause of any prediction. The shared decoder receives primary and secondary targets, and the proportions differ sharply.

The three pairs passes contribute 34,563 score targets. The earlier querybase pass and three query passes followed by pairs give 19,790 low, 7,977 midpoint and 29,617 high exposures in mass38. This excludes the parent input4 fit, which used its own weighting. Interrupted39 is a separate candidate pack. It reuses existing answers after an intervening drawing. Its 1,720 neutral replies and 432 refusals carry no score target. Counting all these as midpoint scores would teach the wrong action.

## What the policy received

1. [refit.py](../../../../tools/simulation/refit.py) selected 3,029 scores on the open question's axis from the consensus and mirrored visitor tables through visitor 100. Each literal in the current SOP reading indexes [a shared embedding table](../../../../models/common/encoder.mjs#L125). The policy adds their sum to the argument query. It compares the query with the five score keys. The optimizer learned `current.weight` with the rest frozen.
2. [gain.py](../../../../tools/simulation/gain.py) kept that table and learned how much it contributes to each operation and argument slot. The stored observe and infer score coefficients are 0.451 and 0.106 for toolVSS, 0.426 and 0.119 for wireVSS. [network.mjs](../../../../models/common/network.mjs#L69) reads these tensors and [applies them to the pointer logits](../../../../models/common/network.mjs#L213).
3. [exchanges-v1](../../../../tools/simulation/exchanges/run.py) used [separate initial weights](../../../../tools/simulation/mixed.py#L126) and only table groups 008 and 016. [Input4](../../../../models/common/exchanges.mjs#L28) includes current world state, previous requests and replies and the current request. Both input4 and mass38 contain the ordinary SOP embeddings. Neither contains `current.weight` or `gain.weight`. [Mass38](../../../../tools/simulation/mass38/train.py#L50) continues input4 through querybase, query and pairs. It keeps the word and lexical transforms frozen.

The score must be chosen by the policy. The drawing lookup is unrelated. These counts show no evidence that a lookup, word list or postprocessor could legitimately replace a learned comparison. Refit the comparison on the new policy's own keys to measure its effect.

## Reproduction and limitations

Run `python3 -B tools/simulation/lookup41/profile_audit.py` with NumPy installed after materializing the [mass38](../../../../tools/simulation/mass38/README.md) packs in `runs` and [interrupted39](../../../../tools/simulation/interrupted39/README.md) in `/dev/shm/interrupted39`. The script checks both archive chains, all seven order hashes, active operation counts and the typed labels against the recorded open questions. The [index](profile-labels.tsv.gz) contains zero-based turn and decision addresses for each score, with pack and axis identity. [Raw results](profile-audit.json) include the pole names and distributions for all 54 dimensions, each source and each stage.

The open question identifies the axis. Its wording does not specify a true score. Poles here describe the training label, and the synthetic writer's intended score is not independently established truth. These are exposure counts, not counts of independent people or measures of generalization.
