# Status · 26 December 2026, 05:27

Rewritten each time. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 3.0.174**, since 25 December, 15:33 (nlu-demo `27fc6678`, archive `998e4f0d616f5e5a…`, version 14 of execution, tools of `424a1ad`). Nothing was published in the night.

**For the review, `models/review/candidate.zip`** = `7dd7e7b6ffcb5997…`, version 17 of execution: the mean of the three passes of `runs/v35`. Tools of this commit, reader package `fff88f4e…` (soplang-nlu `86808dec`). It replaces `41ff529d752e…`. One more fit, `v36`, ends about 06:35; the better of the two is proposed for publication as 4.0.175.

## Measured, in percent

A: the model on the page. B: the evening's fit, all data up to 25 December. C: the model in the slot until now, with data for the missing operations and corrected descriptions. D: the slot now, C's data with the new list of words.

| | cases | A page | B | C | **D slot** |
| --- | ---: | ---: | ---: | ---: | ---: |
| **1. Development sets**, steps asked: done | ~4,600 steps | 80 | 81 | 80 | 80 |
| steps ignored | | 9 | 9 | 10 | 9 |
| steps done wrong | | 11 | 10 | 10 | 11 |
| whole drawings right | 1,049 | 62 | 64 | 63 | 63 |
| a node that should stay is gone | 1,049 | 1.4 | 1.2 | 1.0 | 1.0 |
| negations exact | 89 | 54 | | | **70** |
| **2. Operations missing from the data until now**: message exact | 325 | 5 | 4 | 62 | **67** |
| a node destroyed | 325 | 12 | 12 | 6 | **3** |
| **3. Requests no tool can serve**: said so, drawing untouched | 40 | 0 | 0 | **43** | 38 |
| **4. Written messages kept out of the fits**: message exact | 1,918 | 68 | 79 | 81 | **83** |
| a node destroyed | 1,918 | 2.7 | 1.9 | 1.8 | **1.5** |
| of these, the node is not named ("the last two") | 739 | 64 | 76 | 81 | **85** |

- Sets 1: `cases/starts162` and `edits`, development material, read many times. A was measured with its tools of 25 December, D with those of this commit, B and C with those of the night.
- Sets 2 and 3: `cases/context/othertools`, written by Opus on 26 December. The candidates were compared on them. Set 3 has 40 cases: 38 and 43 are 15 and 17 of them.
- Set 4: a twelfth of the written conversations, never trained on. The same writers wrote the training data, so it is easier than real use. Its failures were read.
- The three passes of D gave 638, 640 and 655 whole drawings of 1,049 and their mean 663. The page has 649.

**Hidden sets of the review, 03:45** (its numbers, 587 messages, in percent): negations exact 67 for A and 74 for C; "all except X" 68 and 84; deletions asked and done 69 and 76; layout 38 and 52; lists 43 and 50; changes to a drawing, done / ignored / wrong, 79 / 17 / 4 and 77 / 17 / 6; a node that had to stay is gone after 12 and 7 of 587 messages. D has no such table yet.

## How each was made

| | run | start | data | passes |
| --- | --- | --- | --- | --- |
| B | `v31` | `v29` pass 3 | `old7`, `v23`, `v24`, `v30`: 638,646 rows | mean of 3 |
| C | `v34` | `v33`, mean of 3 | the same and round 14 (705,298 rows), then 16,864 conversations built again under version 16 (`v34/data`, 195,101 rows) | 1 of 3 |
| slot | `v35` | `v34` pass 2 | the same rows, all but `old7` packed again under version 17 | mean of 3 |
| running | `v36` | mean of `v35` | 785,788 rows: the same and round 15, packed under version 18, names decided by the reading | 3, 05:09 to about 06:35 |

All: job `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`. Set aside: `v32`, the fast variant (17 nodes lost for 13), and weights between B and C (the drawings stay, the new operations are lost).

**What the new list of words costs.** On the first pass, where a name holds a word that the list shows for the first time ("search index", "claims desk"), whole drawings fell from 66 to 60 of 100; where no name holds a shown word they rose from 66 to 73. `v36` hides such words inside names. 280 rows of `v34/data` were left out of it: today's tools do not carry them out as recorded.

## Changed in the night

- **Version 16 of execution:** a lookup resolves a description on the board: "the last two", "the green one". Before it, 16,864 of 51,633 conversations taught the policy to point at a node it is not shown.
- **Version 17:** the list of words the policy is shown, made again (2,111 words). The list of 23 December lacked "undo", "redo", "reverse", "clear": "Undo." and "Redo." were one input.
- **Version 18, its first model is being fitted** (`697d3e1`, `770405e`): the list is made with the rows of a fit and travels in the archive; a fit does not start on a list that is not that of today. Outside the names, 3,453 words. Inside a nominal, where the names stand, only the 1,019 words of the tools and none taken from the requests: the reading decides (owner, 24 and 26 December). Of the nominals that open with "a", "the", "my" or a count, 96 of 100 are no name, and the policy sees those words. A first trial of this rule on 24 December, on far less data, lost 18 of 261 drawings.
- **Nodes told by their arrow** (`30bd8f0`): "the one before X", "whoever X passes things to" are resolved from the arrows on the board, whatever the verb. Of the development requests that need it 1 of 20 succeeded, so round 15 was written for it.
- **Clearing rule** (`077a9cf`, fault 1 of the review): "off", "over", "fresh" and "replace" no longer allow the drawing to be cleared. All 584 taught clearing messages hold another word of clearing.
- **`check-batch.py`** reads every case set (`cc4be08`). It found one sentence of `othertools/outside` (u009) in the training data since an earlier day; it is out of every fit from `v36` on.

- **Found on a page built with version 18, and repaired** (`20cc381`, `3b6ab47`): "Make nodes Alder, Birch, Cedar and Damson." named the first node "nodes Alder"; "Make Office wider." was refused for want of a number and now widens by a quarter; "Undo." with nothing to undo answers "There is nothing to undo.". The measures of D are the same before and after.

## Known wrong

- Unasked deletions: 13 nodes on the hidden sets with C, 14 with A; 7 of the 13 came from the clearing fault. The page asks the visitor before every deletion.
- Wrong steps on changes to a drawing: 12 with C, 8 with A. Not read yet.
- "The same again for X": 0 of 20; it needs an operation that does not exist.
- `conv-n` and `conv-9c`, deletions said softly, stay out of every fit. The rows of `old7` were not built again.

## Data and tools

Batch `starts162`: 56,828 written requests and conversations. Round 15, 04:01 to 04:16: 3,818 conversations, 4,743 messages, on the ends of arrows that are not said by name. Round 14: 5,672 conversations, 9,694 messages, 5,273 by Sonnet 5.6 and 4,421 by Haiku 5.5. Reader: the end of a line now divides two names. 347 tests, audit passes.
