# Status · 26 December 2026, 06:58

Rewritten each time. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 4.0.175**, since 26 December, 06:57 (nlu-demo `e4b23ad6`, tag `webmeet-4.0.175`, build `04624206fc4020df`, archive `d9aa192020ea7dd3…`, **version 18** of execution, tools of `bf980a5`, reader package `fff88f4e…` of soplang-nlu `86808dec`). It is the mean of the three passes of `runs/v36` and replaces 3.0.174. Published once, at the end of the round, as the owner asked on 25 December, 23:29, after the review of 06:55: on its five hidden sets every line is equal or better, and nodes lost unasked fall from 14 to 5. The 136 files of the build on the public page are the ones checked here.

**`models/review/candidate.zip`** is the same archive. The next candidate is `v37`, in preparation.

## Measured, in percent

| | cases | 3.0.174 | `v35` | **4.0.175** (`v36`) |
| --- | ---: | ---: | ---: | ---: |
| **1. Development sets**, steps asked: done | ~4,600 steps | 80 | 80 | **84** |
| steps ignored | | 9 | 9 | **7** |
| steps done wrong | | 11 | 11 | **9** |
| whole drawings right | 1,049 | 62 | 63 | **69** |
| changes to a drawing right | 300 | 91 | 90 | 91 |
| a node that should stay is gone | 1,049 | 1.4 | 1.0 | **0.8** |
| negations exact | 89 | 54 | 70 | **71** |
| **2. Operations missing from the data until now**: message right | 325 | 5 | 67 | **70** |
| a node destroyed | 325 | 12 | **3** | 4 |
| **3. Requests no tool can serve**: said so, drawing untouched | 40 | 0 | 38 | **48** |
| **4. Written messages kept out of the fits**: message right | 1,918 | 68 | 84 | **85** |
| a node destroyed | 1,918 | 2.7 | **1.5** | **1.5** |
| of these, the node is not named ("the last two") | 739 | 65 | 85 | **88** |

- **Sets 2 to 4 are now compared as a visitor sees the drawing** (`messages.mjs`): the same nodes and arrows by name, whatever the order they were made in, places only where the message asks for them. Until 05:50 a drawing made in another order counted as wrong; that hid 13 to 24 messages of set 4 for each model.
- Set 1: `cases/starts162` and `edits`, development material, read many times. The three passes of `v36` gave 696, 708 and an unmeasured third; their mean 722 whole drawings of 1,049; 3.0.174 has 649.
- Sets 2 and 3: `cases/context/othertools`, written by Opus on 26 December. The candidates were compared on them. Set 3 has 40 cases: 38 and 48 are 15 and 19 of them.
- Set 4: a twelfth of the written conversations, never trained on. The same writers wrote the training data, so it is easier than real use. Its failures were read.
- 3.0.174 and `v35` were measured before the three lookup repairs of 06:20, `v36` after them. The repairs are worth 5 or 6 messages of set 4 and took none away.
- **The page built with it, in local Chromium** (build `04624206fc4020df`): the ten replay stories reach 143 nodes and 147 arrows, a profile in 9 of 10, nothing deleted; the longest reply 1.2 s; three conversations over all the operations, dragging by touch and mouse, questions, "all nodes except": no page error. Known: with auto-draw off and an empty board "Arrange everything as a ring." adds nodes.

- **The rule that completes a name** (`parameters/label.mjs`, `whole-name.mjs`), counted on sets 1 and 4 with this archive: of 3,181 names the policy chose it repaired 50 and spoiled 7 ("Point Quarry at Orchard" drew "Quarry at Orchard"; "Store A" became "Store"). It stays; the 7 are being repaired.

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

**Hidden sets of the review, 03:45** (its numbers, 587 messages, in percent; A is the page, C the model that was in the slot then, `v34`): negations exact 67 for A and 74 for C; "all except X" 68 and 84; deletions asked and done 69 and 76; layout 38 and 52; lists 43 and 50; changes to a drawing, done / ignored / wrong, 79 / 17 / 4 and 77 / 17 / 6; a node that had to stay is gone after 12 and 7 of 587 messages. The slot has no such table yet.

## How each was made

| | run | start | data | passes |
| --- | --- | --- | --- | --- |
| B | `v31` | `v29` pass 3 | `old7`, `v23`, `v24`, `v30`: 638,646 rows | mean of 3 |
| C | `v34` | `v33`, mean of 3 | the same and round 14 (705,298 rows), then 16,864 conversations built again under version 16 (`v34/data`, 195,101 rows) | 1 of 3 |
| fallback | `v35` | `v34` pass 2 | the same rows, all but `old7` packed again under version 17 | mean of 3 |
| **slot** | `v36` | mean of `v35` | 785,788 rows: the same and round 15, packed under version 18, names decided by the reading | mean of 3, 05:09 to 06:36 |

All: job `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`. Set aside: `v32`, the fast variant (17 nodes lost for 13), and weights between B and C (the drawings stay, the new operations are lost).

**What the new list of words costs.** On the first pass, where a name holds a word that the list shows for the first time ("search index", "claims desk"), whole drawings fell from 66 to 60 of 100; where no name holds a shown word they rose from 66 to 73. `v36` hides such words inside names. 280 rows of `v34/data` were left out of it: today's tools do not carry them out as recorded.

## Changed in the night

- **Version 16 of execution:** a lookup resolves a description on the board: "the last two", "the green one". Before it, 16,864 of 51,633 conversations taught the policy to point at a node it is not shown.
- **Version 17:** the list of words the policy is shown, made again (2,111 words). The list of 23 December lacked "undo", "redo", "reverse", "clear": "Undo." and "Redo." were one input.
- **Version 18, its first model is being fitted** (`697d3e1`, `770405e`): the list is made with the rows of a fit and travels in the archive; a fit does not start on a list that is not that of today. Outside the names, 3,453 words. Inside a nominal, where the names stand, only the 1,019 words of the tools and none taken from the requests: the reading decides (owner, 24 and 26 December). Of the nominals that open with "a", "the", "my" or a count, 96 of 100 are no name, and the policy sees those words. A first trial of this rule on 24 December, on far less data, lost 18 of 261 drawings.
- **Nodes told by their arrow** (`30bd8f0`): "the one before X", "whoever X passes things to" are resolved from the arrows on the board, whatever the verb. Of the development requests that need it 1 of 20 succeeded, so round 15 was written for it.
- **Clearing rule** (`077a9cf`, fault 1 of the review): "off", "over", "fresh" and "replace" no longer allow the drawing to be cleared. All 584 taught clearing messages hold another word of clearing.
- **`check-batch.py`** reads every case set (`cc4be08`). It found one sentence of `othertools/outside` (u009) in the training data since an earlier day; it is out of every fit from `v36` on.
- **Found on a page built with version 18, and repaired** (`20cc381`, `3b6ab47`): "Make nodes Alder, Birch, Cedar and Damson." named the first node "nodes Alder"; "Make Office wider." was refused for want of a number and now widens by a quarter; "Undo." with nothing to undo answers "There is nothing to undo.". The measures of the slot are the same before and after.

- **Three lookup repairs, 06:20** (`22f30d2`, `8ce8068`, `a658665`): a later part of a message knows the nodes its earlier parts spoke of, "Colour Audit pink, and the other one teal."; a lookup that finds nothing reads the phrase to its end, "make the" of "make the all nodes like a database"; "the other two" are two. Both attempts stay in the record.

## Known wrong

- Unasked deletions: 13 nodes on the hidden sets with C, 14 with A; 7 of the 13 came from the clearing fault. The page asks the visitor before every deletion.
- Wrong steps on changes to a drawing: 12 with C, 8 with A. Not read yet.
- "The same again for X": 0 of 20; it needs an operation that does not exist.
- `conv-n` and `conv-9c`, deletions said softly, stay out of every fit. The rows of `old7` were not built again.

## Data and tools

Batch `starts162`: 98,749 written messages. Round 16, 05:50 to 06:15, ordered by the counts above: 4,585 conversations, 6,171 messages, half by Sonnet 5.6 and half by Haiku 5.5; its 113,007 rows, with the repaired conversations of earlier rounds, were built at 06:51 for the next fit, `v37`, which starts by itself from the mean of `v36`. In 738 conversations of the last rounds two sentences were joined without a space; repaired in the text, the fits up to `v36` were trained before that. Reader: the end of a line now divides two names. 349 tests, audit passes.
