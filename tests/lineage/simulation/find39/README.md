# Can the second edit use the object returned by a lookup?

The answer depends on who makes the first call. With the correct lookup supplied, toolVSS with lookup training selected the right object in 165 of 194 visible development cases. Left to choose its own entire plan, it finished 69 of those boards correctly. Its direct training control finished 30. A supplied lookup measures a step of the policy and cannot count as an autonomous success.

## Scope

Each VSS policy used input4 and seed 731. The joint run used direct edits for the 354 reachable balanced34 colour references. The query run used a lookup followed by the corresponding edit for those same references from the start of training. The [generation and replay procedure](../../../../tools/simulation/find39/README.md) keeps their original texts, worlds, edit calls and replies unchanged. The other four balanced34 colour references lack a reachable exact lookup query. They retain the original direct label in training and are outside this diagnostic.

The development arms use the [25 reserved families](split.json) from the fresh cohort, eight newly authored worlds per family. Six of 200 requests lack a reachable lookup for the assigned colour. These six remain outside both comparison arms. No fresh family has been used in these four fits. This is exposed development material. The training rows are shown separately because those inputs were seen in training.

## Policy choosing every call

Each row counts requests. The exact lookup, slot and edit columns form a sequence. The slot counts requests with that exact first lookup followed by the matched object in the designated role. The edit requires all arguments of the next call. The final board column accepts any plan that reaches the exact expected scene without a pending action or execution error.

| Partition | Policy | Labels | Requests | Starts with lookup | Exact lookup | Then correct slot | Then exact edit | Final board |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Development | toolVSS | joint | 194 | 32 | 31 | 27 | 10 | 30 |
| Development | toolVSS | query | 194 | 84 | 83 | 70 | 51 | 69 |
| Development | wireVSS | joint | 194 | 21 | 20 | 15 | 4 | 19 |
| Development | wireVSS | query | 194 | 58 | 55 | 37 | 28 | 39 |
| Training | toolVSS | joint | 354 | 0 | 0 | 0 | 0 | 205 |
| Training | toolVSS | query | 354 | 331 | 331 | 331 | 306 | 315 |
| Training | wireVSS | joint | 354 | 0 | 0 | 0 | 0 | 304 |
| Training | wireVSS | query | 354 | 330 | 330 | 330 | 325 | 336 |

Matching development IDs on final board correctness, toolVSS gained 44 cases and lost 5. Of the 25 parent families, 18 improved, 6 tied and 1 declined. wireVSS gained 25 cases and lost 5, with 13 families improving, 11 tying and 1 declining.

## Policy after an externally supplied lookup

The executor receives the expected typed query and returns a real singleton. The policy chooses the following call and stop. The slot is the designated target, source or destination. A model can point to the right object with the wrong operation. The exact second call and exact board plus immediate stop have the same totals here. These flags are recorded independently.

| Partition | Policy | Labels | Requests | Correct operation | Correct slot | Both | Exact edit | Exact board and stop |
|---|---|---|---:|---:|---:|---:|---:|---:|
| Development | toolVSS | joint | 194 | 137 | 79 | 79 | 53 | 53 |
| Development | toolVSS | query | 194 | 170 | 165 | 160 | 137 | 137 |
| Development | wireVSS | joint | 194 | 43 | 39 | 39 | 20 | 20 |
| Development | wireVSS | query | 194 | 124 | 128 | 122 | 103 | 103 |
| Training | toolVSS | joint | 354 | 255 | 94 | 94 | 81 | 81 |
| Training | toolVSS | query | 354 | 354 | 354 | 354 | 329 | 329 |
| Training | wireVSS | joint | 354 | 122 | 109 | 109 | 107 | 107 |
| Training | wireVSS | query | 354 | 354 | 354 | 354 | 349 | 349 |

## Changing the referent

Each row compares the same message and supplied lookup on two boards. Two objects exchange colours. The unique hit changes from one object to the other. The other end of an arrow must stay fixed. All 354 training pairs and 194 development pairs have legal alternative edits. The development ledger includes two unsuccessful peer attempts before the successful alternatives.

| Partition | Policy | Labels | Pairs | Slot right on both | Operation and slot right on both | Exact edit on both |
|---|---|---|---:|---:|---:|---:|
| Development | toolVSS | joint | 194 | 71 | 71 | 44 |
| Development | toolVSS | query | 194 | 165 | 160 | 134 |
| Development | wireVSS | joint | 194 | 37 | 37 | 17 |
| Development | wireVSS | query | 194 | 128 | 122 | 101 |
| Training | toolVSS | joint | 354 | 54 | 54 | 44 |
| Training | toolVSS | query | 354 | 347 | 347 | 320 |
| Training | wireVSS | joint | 354 | 90 | 90 | 87 |
| Training | wireVSS | query | 354 | 321 | 321 | 315 |

## What could flatter these results

All worlds use a single horizontal row and unambiguous colours. The 194 eligible cases share 25 families. The same writer supplied many messages, and the assigned reference is a writing instruction with no independent semantic check. Restricting the diagnosis to reachable lookups removes one source of failure. Swapping colours changes both the original board and the lookup result, so it cannot identify which signal caused the new choice. A legal alternative edit may also conflict with other words in the unchanged message. One training seed gives no estimate of variation across fits.

## Audit trail

Every table above uses the adjacent gzip ledgers. The `second-{partition}-{policy}-{labels}.jsonl.gz` files contain the per-ID conditional and autonomous decisions. The `follow-{partition}-{policy}-{labels}.jsonl.gz` files pair the original and altered choices. The `swaps-{partition}.jsonl.gz` files contain the alternative scenes and typed edits. Each adjacent JSON summary identifies its inputs and hashes the uncompressed ledger. The policy summaries also identify the weights and menu. Read `training` and `development` as distinct partitions.

| Work under pworker | Training | Development |
|---|---|---|
| Joint second step | gpu-6dd5335605e2 | gpu-9fcc1df4cc2f |
| Query second step | gpu-0907b5c1e2eb toolVSS, gpu-8929f9e843d5 wireVSS | gpu-141be9c57450 toolVSS, gpu-650003381884 both |
| Exchange colours | gpu-dafa2bfaa8b2 | gpu-1a6801ef1ffa |
| Joint changed targets | gpu-b7061cb0229e | gpu-586e6d0d4b18 |
| Query changed targets | gpu-f97454b33b1e | gpu-141be9c57450 toolVSS, gpu-cabc31f8c138 both |

The repeated toolVSS query run verified the exact same development ledgers.
