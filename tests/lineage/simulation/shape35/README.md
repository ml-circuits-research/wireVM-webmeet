# R33.5 · Shape names and shape changes in training

**The old editor strongly associates a shape change with a newly created node. It rarely supplies the shape word as the new node's label.** The recent order32 and order33 continuations have many examples of changing an existing shape. The exact training data do not support a blanket explanation that a model names new nodes after shapes because most labels taught that behaviour.

This is a read-only count of supervised actions. No prediction was made. We inspected typed programs and associated metadata. No evaluation sentence or visitor wording enters these counts. [Reproduction](../../../../tools/simulation/shape35/README.md) · [Exact literal IDs and three-seed exposures](literals.md)

## What the actions mean

A **label** is an explicit `tool.draw-node` name whose full decoded value equals a registered shape alias ignoring case. A **primitive** is `tool.draw-shape`, which gets its label from the executor. A **new edit** is `tool.draw-set` on `p.shape` targeting an object created earlier in the same request. An **existing edit** targets a node present before the request. Renames and other label changes appear separately in the raw ledger. One request can contain multiple actions. Counts below are before epoch repetition.

| Training source or view | Turns | Shape labels | Primitives | New edits | Existing edits |
| --- | ---: | ---: | ---: | ---: | ---: |
| Editor train, excluding context-only turns | 895,889 | 363 | 1,911 | 27,824 | 5,632 |
| Editor context only, excluded from supervision | 40,425 | 7 | 0 | 0 | 0 |
| Editor eligible for the board experiment | 672,557 | 351 | 1,717 | 25,847 | 5,632 |
| Accepted in that board experiment | 497,405 | 0 | 0 | 0 | 5,632 |
| Exchange policy input 1 and input 4, each | 9,822 | 2 | 37 | 299 | 87 |
| Order32 scene or request order, each | 1,804 | 0 | 0 | 0 | 546 |
| Order33 scene or request order, each | 2,470 | 0 | 0 | 0 | 832 |
| Balanced34 scene | 3,309 | 215 | 0 | 0 | 761 |
| Stories35 scene or repeated controls, each | 2,488 | 0 | 0 | 0 | 932 |
| Mixed35 recorded, separate from the above fits | 220 | 1 | 0 | 18 | 25 |

The rows overlap. They must not be added. The old editor is a source inventory. The accepted board experiment is a specific selection from one training pipeline. Neither total proves that a particular checkpoint saw every source example.

The 363 explicit editor labels consist of 359 `literal.Cloud`, two `literal.Star`, one `literal.Database` and one `literal.Note`. No exact typed literal ID occurs as both label and existing-node shape in that edition. For `circle` the editor supplies 363 existing edits, 3,010 new edits, 158 primitives and zero node labels. All 5,632 existing shape edits occur as action one. All 27,824 new edits are action two after creating that node. The 87 and 299 shape edits in the exchange input follow the same position split. These are strong position associations even where there is no matching label literal.

## How the target was identified

Only recorded `how` metadata establishes a reference style in this audit. The object ID was resolved in every shape edit. An unrecorded style means we cannot tell how the person referred to that object. The old editor has no such annotations. All accepted backward31 shape edits concern pre-existing objects.

| Accepted batch | Turns | Shape labels | Existing edits | Name | Position | Property | Pronoun | Unrecorded |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 846 | 0 | 217 | 162 | 22 | 17 | 16 | 0 |
| Retry | 71 | 0 | 17 | 6 | 1 | 2 | 8 | 0 |
| Multiple | 957 | 0 | 336 | 336 | 0 | 0 | 0 | 0 |
| Timeline | 666 | 0 | 286 | 286 | 0 | 0 | 0 | 0 |
| Memory | 384 | 0 | 126 | 0 | 0 | 0 | 126 | 0 |
| Control | 384 | 0 | 126 | 126 | 0 | 0 | 0 | 0 |
| Balanced | 1,505 | 215 | 215 | 72 | 72 | 71 | 0 | 0 |
| Original stories | 1,161 | 0 | 507 | 0 | 0 | 0 | 0 | 507 |

Balanced has 429 verified pairs on identical boards with the same focus and exact literal ID. Of these, 215 pair adding a shape word as a label with setting an existing node's shape, across nine shapes. The other 214 pair a colour word with a colour change. Every pair ID, scene digest and literal is listed in [sources.json](sources.json) under `balancedSiblings`.

## What reached the optimizers

The exchange training records include 4,655 drawing turns. Every drawing call was checked against the saved label hash and packed operation type. The repeated control blocks share the same underlying examples. The exchange policy records five passes. Exposure counts for each scene continuation include three passes plus its own exchange sample. For example, order32 seed 731 supplied 1,677 existing edits, 199 new edits, 23 standalone primitives and zero shape labels. The 1,804 distinct order32 input rows themselves contain 546 edits on existing nodes, including 504 marked as named.

A separate argument fit can train which object to point to. The transfer32 expanded trace contains 570 shape target slots among 2,896 supervised slots. The balancedPointer34 supplement contributes 215 such targets among 1,292 slots. The storyPointer35 ledger records 932 among 8,433. Creating a named node supplies no existing-object choice. These counts cannot be used as evidence that a pointer fit taught the policy whether to create or edit.

The expanded stories and their rehearsal control have the same 932 existing edits per pass, including 264 first actions and 668 second actions. Neither stream contains a shape edit on the newly added object. The separate mixed35 recordings include 18 new edits spread across positions 2 through 8. Their inclusion in this audit does not establish use by a trained policy.

## Evidence and limits

[Source summaries](sources.json) and [source actions](sources.jsonl.gz) cover the original edition and accepted training cohorts. [Optimizer summaries](training.json) and [training actions](training.jsonl.gz) cover actual recorded inputs, repetitions and side studies. The training check also verifies 5,666 board-remapping hashes, including 34 relabelling actions. The first comparison of serialized scene hashes found different field orders in stored preceding results and current inputs. The final audit requires full typed equality as well as a matching original serialization. No source data changed.

**What could flatter this result.** These are action frequencies. They cannot measure the clarity, diversity or semantic adequacy of the language used for those actions. A common label such as Cloud can name an ordinary diagram component. Counts among reused requests or sibling variants cannot be treated as independent sample sizes. An exact label count does not determine which action an unseen sentence will elicit.
