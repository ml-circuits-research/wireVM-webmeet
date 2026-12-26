# Status · 26 December 2026, 11:27

Rewritten each time. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 4.0.175**, since 26 December, 06:57 (nlu-demo `e4b23ad6`, tag `webmeet-4.0.175`, archive `d9aa192020ea7dd3…`, **version 18** of execution, tools of `bf980a5`, reader package `fff88f4e…` of soplang-nlu `86808dec`). The mean of the three passes of `runs/v36`.

**`models/review/candidate.zip`** is still `v37` (archive `79d008e7f030040f…`, version 18, 844,934 rows). **It is proposed for the page as 4.0.176, with the repaired tools; the owner's word is awaited.** The review of 10:10, on its hidden sets: changes done 167 of 204 steps for 164, unasked changes 19 for 27, but 7 nodes lost for 5, asked deletions 44 of 58 for 47, and two unasked renames. The two nodes were first taken as a reason to hold it; that was wrong, since every larger set says the opposite:

| messages where a node that should be there is not | cases | 4.0.175 | `v37` |
| --- | ---: | ---: | ---: |
| set 1, development | 1,049 | 8 | 7 |
| set 2, rare operations | 325 | 14 | 11 |
| set 4, kept out of the fits | 1,918 | 28 | 18 |
| hidden sets of the review | 587 | 5 | 7 |

The 18 of set 4 were read: in 8 the model deleted something it should not have, in 10 a node was not added or got another name. Of the 8, some are doubtful as requests ("Conveyor 23 I could take or leave."), some are plain faults ("Just Paper Drawers. Take Canvas Rolls away." deletes Paper Drawers).

**Being made: `v38`**, version 19. Since 10:48 every written conversation is built again by the tools of one commit (`73b542b`), five versions of the names each; then packs, a trial, and three passes from the mean of `v37`. The earlier rows came from builds of different days and contradicted each other. `old7`, 199,240 rows packed for version 7, is left out of this fit and tried apart.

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

Names passed over: 117 of 327 wrong drawings lack a node, 161 names. 29 were not offered whole by the reader, 51 were cut otherwise, 81 were offered and not used, as often at the start of a message as at its end.

## How each was made

| | run | start | data | passes |
| --- | --- | --- | --- | --- |
| B | `v31` | `v29` pass 3 | `old7`, `v23`, `v24`, `v30`: 638,646 rows | mean of 3 |
| C | `v34` | `v33`, mean of 3 | the same and round 14 (705,298 rows), then 16,864 conversations built again under version 16 (`v34/data`, 195,101 rows) | 1 of 3 |
| fallback | `v35` | `v34` pass 2 | the same rows, all but `old7` packed again under version 17 | mean of 3 |
| **page** | `v36` | mean of `v35` | 785,788 rows: the same and round 15, packed under version 18, names decided by the reading | mean of 3, 05:09 to 06:36 |
| slot | `v37` | mean of `v36` | 844,934 rows: the same, round 16 and the conversations repaired by then | mean of 3, 07:09 to 08:43 |

All: job `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`. Set aside: `v32`, the fast variant (17 nodes lost for 13), and weights between B and C (the drawings stay, the new operations are lost).

**What the new list of words costs.** On the first pass, where a name holds a word that the list shows for the first time ("search index", "claims desk"), whole drawings fell from 66 to 60 of 100; where no name holds a shown word they rose from 66 to 73. `v36` hides such words inside names. 280 rows of `v34/data` were left out of it: today's tools do not carry them out as recorded.

## Repaired after the publication, on main, NOT on the page (`73b542b`)

| | what went wrong |
| --- | --- |
| 1 | **"Delete all the lines." deleted all the nodes**: the lookup read "delete all" and not the phrase. The page has this fault; it asks the visitor first |
| 2 | "Colour Kiln red and everything else blue." did nothing where Kiln was red; "everything else", "all the others" were not what is left |
| 3 | "All … except X", then another change for X: X was changed with the others. Hidden set of the review: 38 to 46 of 50 |
| 4 | A second arrow told by the same words was never found; arrows told by their ends, by signs, or before a verb |
| 5 | A series and a set with a name in it; "twice as large" read as two measures |
| 6 | From version 19: a name that the reading divides is offered whole ("Tenor sax 35" reached the policy as "sax 35"), about 2% of the messages |

These faults also kept written messages out of the training data, because the builder drops a message whose drawing is not the declared one: **10% of the messages written before round 17 never reached a fit**. Of 12,749 messages of the conversations concerned, 3,002 had rows; now 7,815.

Measured with `v37` and the final tools, version 18, all sets: whole drawings 729 of 1,049, changes 276 of 300, negations 63 of 89, nodes lost 7, set 2 235 of 325 with 11 that destroy a node, set 3 22 of 40, set 4 1,651 of 1,918 with 18 that destroy a node. The same as before the repairs of arrows and names, two messages of set 4 better. One loss is known (review): with the archive of the page a new name of four words keeps two, so these tools go with the next model. 372 tests pass, the audit too.

## Known wrong

- **Fault 1 above, on the page**, behind the question to the visitor.
- "Chain Harbour, Mill and Archive." deleted the three nodes; "Take Bird hide and make it a hexagon." deletes the node. Round 17 teaches both, from `v38` on.
- "Connect Harbour to all the others." draws 3 of 7 arrows. Version 19 lets one call draw them all.
- About 4,000 written messages still have no rows: a follow-up without an object ("Red as well."), a node told by its relations ("the one everything goes into"), corrections ("no, I mean from X"), "the other arrow". Deletions said softly stay out on purpose.
- Two nodes both told by their place ("the second from the right") and joined by an arrow: 4 of the 8 failures of that kind on the hidden set.
- One hidden case of the review resizes 10 nodes for one. Cause not found.
- `conv-n` and `conv-9c`, deletions said softly, stay out of every fit.

## Data and tools

Batch `starts162`: about 65,300 conversations, 104,500 messages. Round 17, written this morning from the counts of failures: 4,546 conversations, 5,767 messages. Settings and "Compare models" are done again on branch `settings-compare` of nlu-demo (`ac7fb771`), not published. toolVSS and FunctionGemma are being prepared for a comparison on the same data, branch `compare-models`; their fits run after `v38`.
