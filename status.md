# Status · 26 December 2026, 08:47

Rewritten each time. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 4.0.175**, since 26 December, 06:57 (nlu-demo `e4b23ad6`, tag `webmeet-4.0.175`, build `04624206fc4020df`, archive `d9aa192020ea7dd3…`, **version 18** of execution, tools of `bf980a5`, reader package `fff88f4e…` of soplang-nlu `86808dec`). It is the mean of the three passes of `runs/v36` and replaces 3.0.174. Published once, at the end of the round, as the owner asked on 25 December, 23:29, after the review of 06:55: on its five hidden sets every line is equal or better, and nodes lost unasked fall from 14 to 5. The 136 files of the build on the public page are the ones checked here.

**`models/review/candidate.zip`** is `v37` since 08:47: archive `79d008e7f030040f…`, version 18, tools of `main` (`6e0ddb7` and later, with the repairs below), the mean of three passes from the mean of `v36` on 844,934 rows, 113,007 of them new (round 16 and the repaired conversations), step 0.00006, 07:09 to 08:43. On ordinary requests it is level with the page; it is better on the rare operations and on kept-out messages, and it loses fewer nodes.

## Measured, in percent

| | cases | 3.0.174 | **4.0.175** (`v36`, on the page) | `v37` (candidate) |
| --- | ---: | ---: | ---: | ---: |
| **1. Development sets**, steps asked: done | ~4,360 steps | 80 | **84.1** | 84.2 |
| steps ignored | | 9 | **6.5** | 6.4 |
| steps done wrong | | 11 | **9.4** | 9.5 |
| whole drawings right | 1,049 | 62 | **69** | 69 (728) |
| changes to a drawing right | 300 | 91 | **91** | 92 |
| a node that should stay is gone | 1,049 | 1.4 | **0.8** | 0.7 |
| negations exact | 89 | 54 | **71** | 71 |
| **2. Operations missing from the data until 26 December**: message right | 325 | 5 | **70** | 72 |
| a node destroyed | 325 | 12 | **4** | 3 |
| **3. Requests no tool can serve**: said so, drawing untouched | 40 | 0 | **48** | 55 |
| **4. Written messages kept out of the fits**: message right | 1,918 | 68 | **85** | 86 |
| a node destroyed | 1,918 | 2.7 | **1.5** | 1.1 |
| of these, the node is not named ("the last two") | 739 | 65 | **88** | 89 |
| **5. Round 17**, wordings written because the page fails on them, seen by neither: message right | 597 | | | 26 |

- **Sets 2 to 4 are now compared as a visitor sees the drawing** (`messages.mjs`): the same nodes and arrows by name, whatever the order they were made in, places only where the message asks for them. Until 05:50 a drawing made in another order counted as wrong; that hid 13 to 24 messages of set 4 for each model.
- Set 5: 600 of the messages of round 17 with an arrow, built without the rule of the tool on arrows so that nothing is left out that the rule spoils; played by the second pass of `v37`, which was not taught them. It is in the training data from the next fit on.
- Set 1: `cases/starts162` and `edits`, development material, read many times. The three passes of `v36` gave 696, 708 and an unmeasured third; their mean 722 whole drawings of 1,049; 3.0.174 has 649.
- Sets 2 and 3: `cases/context/othertools`, written by Opus on 26 December. The candidates were compared on them. Set 3 has 40 cases: 38 and 48 are 15 and 19 of them.
- Set 4: a twelfth of the written conversations, never trained on. The same writers wrote the training data, so it is easier than real use. Its failures were read.
- 3.0.174 and `v35` were measured before the three lookup repairs of 06:20, `v36` after them. The repairs are worth 5 or 6 messages of set 4 and took none away.
- **The page built with it, in local Chromium** (build `04624206fc4020df`): the ten replay stories reach 143 nodes and 147 arrows, a profile in 9 of 10, nothing deleted; the longest reply 1.2 s; three conversations over all the operations, dragging by touch and mouse, questions, "all nodes except": no page error. Known: with auto-draw off and an empty board "Arrange everything as a ring." adds nodes.

## Why messages fail, by counting

`starts162/counted-gaps.py` puts the taught messages of a way of asking beside its success on set 4 (`v36`, pass 1).

| | taught messages | right | after round 16 |
| --- | ---: | ---: | ---: |
| one arrow in the message | 15,400 | 83% | 15,716 |
| two | 7,361 | 67% | 7,615 |
| three or four | 3,880 | 52% | 4,580 |
| five or more | 872 | 2 of 12 | 906 |
| an arrow only mentioned, not asked for | 111 | not measured | 230 |

- **Not every gap was the data.** "The other one" had 1,848 messages and 20 of 35 right. In a message of two parts the first part wiped out which nodes had been mentioned, so the lookup of the second found nothing; the builder dropped the same conversations from the training data. Repaired; 24 of 35.
- Of 296 failures of set 4, a lookup found nothing in 45; in the other 251 the policy itself chose wrongly.
- **The labels are good.** Of 1,200 messages the model was trained on, the first pass still got 93 wrong; all 93 were read, and the label is doubtful in two or three. Of 45 failures of set 4 read by hand, text or label was doubtful in 5.

**What a count of the failures of 4.0.175 says is missing from the data** (07:00). Round 17 is ordered from it, `kinds-many.json`, 49 calls.

| fails on | taught messages today |
| --- | ---: |
| a rename told without the word "rename" (10 of the 26 failing edits) | under half of 2,472; "replace" and "shorten" 0 |
| an arrow told by its end first (6 of 26) | about 150 of 43,954 with an arrow |
| a size changed by a step, "a bit bigger" (5 of 26) | 98 of 7,689 |
| a size changed by a factor, "double" | 39 |
| "chain", "string" and other verbs that join nodes | 106 |
| "A with B, B with C" | 5 |

Names passed over: 117 of 327 wrong drawings lack a node, 161 names. 29 were not offered whole by the reader, 51 were cut otherwise, 81 were offered and not used, as often at the start of a message as at its end.

## How each was made

| | run | start | data | passes |
| --- | --- | --- | --- | --- |
| B | `v31` | `v29` pass 3 | `old7`, `v23`, `v24`, `v30`: 638,646 rows | mean of 3 |
| C | `v34` | `v33`, mean of 3 | the same and round 14 (705,298 rows), then 16,864 conversations built again under version 16 (`v34/data`, 195,101 rows) | 1 of 3 |
| fallback | `v35` | `v34` pass 2 | the same rows, all but `old7` packed again under version 17 | mean of 3 |
| **slot** | `v36` | mean of `v35` | 785,788 rows: the same and round 15, packed under version 18, names decided by the reading | mean of 3, 05:09 to 06:36 |

All: job `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`. Set aside: `v32`, the fast variant (17 nodes lost for 13), and weights between B and C (the drawings stay, the new operations are lost).

**What the new list of words costs.** On the first pass, where a name holds a word that the list shows for the first time ("search index", "claims desk"), whole drawings fell from 66 to 60 of 100; where no name holds a shown word they rose from 66 to 73. `v36` hides such words inside names. 280 rows of `v34/data` were left out of it: today's tools do not carry them out as recorded.

## Repaired after the publication, on main, NOT on the page (`6e0ddb7`)

| | what went wrong | commit |
| --- | --- | --- |
| 1 | **"Delete all the lines." deleted all the nodes.** The lookup read the hint "delete all" and not the phrase. The page has this fault; it asks the visitor before it deletes | `1d09b8d`, `b32ff4c` |
| 2 | What is so already stopped the rest: "Colour Kiln red and everything else blue." did nothing where Kiln was red | `6e0ddb7` |
| 3 | "Everything else", "all the others" were not understood as what is left | `3b1387e` |
| 4 | The rule that completes a name spoiled 7 names of 3,181 and repaired 50; now 5 better, 0 worse, the rest left to the policy | `8407539` |
| 5 | "Twice as large" was read as two measures | `ba75337` |

Measured with the archive of the page and the repaired tools, all sets: whole drawings 724 of 1,049 (722 before), changes 273 of 300 (274), negations 65 of 89 (63), nodes lost 8 (8), set 2 227 of 325 (227), set 4 1,631 of 1,918 (1,631) with 28 that destroy a node (28). The sets hardly contain these wordings, so they show that nothing broke, not what was gained; the gain was seen on about 60 requests written for the purpose. The one change lost: "Set Car Lift to a rectangle, with no rounded corners." All tests pass, the audit too. `npm run audit` now also says which words of the tools the proposed policy is not shown: 1 of 1,020, "else".

Changed in the night, versions 16 to 18 of execution: see `git log` and the release notes of 4.0.175 in nlu-demo.

## Known wrong

- **Fault 1 above, on the page**, behind the question to the visitor.
- "Chain Harbour, Mill and Archive." deleted the three nodes: the policy does not know the verb. Round 17.
- "Connect Harbour to all the others." draws 3 of 7 arrows: one call an arrow, to nodes the policy is not shown. Version 19 of execution (branch `arrows-to-rows`, `f63535c`) lets one call draw them all and one call reverse a set of arrows; it needs a fit, the one after `v37`.
- "Take Bird hide and make it a hexagon." deletes the node: 4 taught messages of 99,398 say it so. Round 17.
- Not possible today: "the same colour as Kiln", "reverse all the arrows", "the same again for X".
- One hidden case of the review resizes 10 nodes for one; 12 requests of the same kind written here were right. Cause not found.
- 186 taught conversations with "everything else" or "all the others", and those with sets of arrows, were built with the old lookup. To be built again for the fit after `v37`.
- `conv-n` and `conv-9c`, deletions said softly, stay out of every fit. The rows of `old7` were not built again.

## Data and tools

Batch `starts162`: 98,749 written messages. Round 16, 05:50 to 06:15, ordered by the counts above: 4,585 conversations, 6,171 messages, half by Sonnet 5.6 and half by Haiku 5.5; its 113,007 rows, with the repaired conversations of earlier rounds, were built at 06:51 for the next fit, `v37`, which starts by itself from the mean of `v36`. In 738 conversations of the last rounds two sentences were joined without a space; repaired in the text, the fits up to `v36` were trained before that. Reader: the end of a line now divides two names. 349 tests, audit passes.
