# Status · 26 December 2026, 03:32

Rewritten each time. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 3.0.174**, since 25 December, 15:33 (nlu-demo `27fc6678`, archive `998e4f0d616f5e5a…`, version 14 of execution, tools of `424a1ad`). Nothing was published in the night.

**For the review, `models/review/candidate.zip`** = `41ff529d752e890e…`, version 16 of execution: the first pass of `runs/v34`. It will be replaced about 05:45 by the model of `runs/v35`, the one meant for the page. Tools of this commit, reader package `fff88f4e…` (soplang-nlu `86808dec`).

## Measured, in percent

A: the model on the page. B: the evening's fit, all data up to 25 December. C: B and data for the operations that were missing. D: C and corrected descriptions, one pass, in the slot.

| | cases | A page | B | C | **D slot** |
| --- | ---: | ---: | ---: | ---: | ---: |
| **1. Development sets**, steps asked: done | ~4,600 steps | 80 | 81 | 80 | 80 |
| steps ignored | | 9 | 9 | 9 | 10 |
| steps done wrong | | 11 | 10 | 11 | 10 |
| whole drawings right | 1,049 | 62 | 64 | 63 | 63 |
| a node that should stay is gone | 1,049 | 1.4 | 1.2 | 1.0 | 1.0 |
| **2. Operations missing from the data until now**: message exact | 325 | 5 | 4 | 59 | **62** |
| a node destroyed | 325 | 12 | 12 | 5 | 6 |
| **3. Requests no tool can serve**: said so, drawing untouched | 40 | 0 | 0 | 43 | **43** |
| **4. Written messages kept out of the fits**: message exact | 1,918 | 68 | 79 | 78 | **81** |
| a node destroyed | 1,918 | 2.7 | 1.9 | 1.7 | 1.8 |
| of these, the node is not named ("the last two") | 739 | 64 | 76 | 76 | **81** |

- Sets 1: `cases/starts162` and `edits`, development material, read many times. A was measured with its tools of 25 December, the others with those of today.
- Sets 2 and 3: `cases/context/othertools`, written by Opus on 26 December. The rows were not read, but B, C and D were compared on them.
- Set 4: a twelfth of the written conversations, never trained on. The same writers wrote the training data, so it is easier than real use. Its failures were read.
- The hidden sets of the review have not been run on B, C or D.

## How each was made

| | run | start | data | passes |
| --- | --- | --- | --- | --- |
| B | `v31` | `v29` pass 3 | `old7`, `v23`, `v24`, `v30`: 638,646 rows | mean of 3 |
| C | `v33` | B | the same and round 14 (`v33`): 705,298 rows | mean of 3 |
| D | `v34` | C | the same, 16,864 conversations built again under version 16 (`v34/data`, 195,101 rows) | 1 of 3 |
| next | `v35` | `v34` pass 2 | the same rows, all but `old7` packed again under version 17 | 3, due about 05:15 |

All: job `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`. Set aside: `v32`, the fast variant (17 nodes lost for 13), and weights between B and C (the drawings stay, the new operations are lost).

## Versions of execution added in the night

- **16:** a lookup resolves a description on the board: "the last two", "the green one", "the others" (`wireVMTools/diagram/parameters/described.mjs`). Before it, 16,864 of 51,633 conversations taught the policy to point at a node it is not shown.
- **17:** the list of words the policy is shown, made again by its rule from 53,010 requests (`structure-words-17.json`, 2,111 words, 1,248 new). The list of 23 December lacked "undo", "redo", "reverse", "clear", "erase", "arrange": they reached the policy as one code, so "Undo." and "Redo." were one input.

## Known wrong

- In D "Redo." may undo and a second "Undo." may redo: the fault that version 17 addresses.
- "Make nodes Alder, Birch." draws a node "nodes Alder": the reader gives the two words as one name.
- Unasked deletions, 14 nodes on the hidden sets with A (review, 16:05), are not measured again. The page asks the visitor before every deletion.
- `conv-n` and `conv-9c`, deletions said softly, stay out of every fit. The rows of `old7` were not built again.

## Data and tools

Batch `starts162`: 53,010 written requests and conversations. Round 14: 5,672 conversations, 9,694 messages, 5,273 by Sonnet 5.6 and 4,421 by Haiku 5.5. Reader: the end of a line now divides two names. 338 tests, audit passes.
