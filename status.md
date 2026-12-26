# Status · 26 December 2026, 04:27

Rewritten each time. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 3.0.174**, since 25 December, 15:33 (nlu-demo `27fc6678`, archive `998e4f0d616f5e5a…`, version 14 of execution, tools of `424a1ad`). Nothing was published in the night.

**For the review, `models/review/candidate.zip`** = `41ff529d752e890e…`, version 16 of execution: the first pass of `runs/v34`. It will be replaced about 05:45 by the best of `runs/v35`. The table of 03:45 used the tools of `85fc288`; since then the clearing rule changed (below). Tools of this commit, reader package `fff88f4e…` (soplang-nlu `86808dec`).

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

**Hidden sets of the review, 03:45** (its numbers, 587 messages, in percent):

| | A page | **D slot** |
| --- | ---: | ---: |
| negations exact, of 72 | 67 | **74** |
| "all except X": changes done, of 50 | 68 | **84** |
| deletions asked and done, of 58 | 69 | **76** |
| layout asked and done, of 56 | 38 | **52** |
| lists exact, of 60 | 43 | **50** |
| changes to a drawing, of 204 steps: done / ignored / wrong | 79 / 17 / 4 | 77 / 17 / 6 |
| messages after which a node that had to stay is gone | 12 of 587 | **7 of 587** |


## How each was made

| | run | start | data | passes |
| --- | --- | --- | --- | --- |
| B | `v31` | `v29` pass 3 | `old7`, `v23`, `v24`, `v30`: 638,646 rows | mean of 3 |
| C | `v33` | B | the same and round 14 (`v33`): 705,298 rows | mean of 3 |
| D | `v34` | C | the same, 16,864 conversations built again under version 16 (`v34/data`, 195,101 rows) | 1 of 3 |
| running | `v35` | `v34` pass 2 | the same rows, all but `old7` packed again under version 17 | 3, due about 05:00 |
| after it | `v36` | mean of `v35` | the same and round 15, packed under version 18, names decided by the reading | 3, about 05:10 to 06:25 |

All: job `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`. Set aside: `v32`, the fast variant (17 nodes lost for 13), and weights between B and C (the drawings stay, the new operations are lost).

**First pass of `v35`, 04:24**, against the second pass of `v34`, in percent: messages kept out of the fits 82 (81), missing operations 66 (61), a node destroyed there 3 (5), no tool serves 50 (43), whole drawings **61 (64)**. The loss is in one place. Where a name holds a word that the new list shows for the first time ("search index", "claims desk"), whole drawings fell from 66 to 60 of 100; where no name holds a shown word they rose from 66 to 73.

## Changed in the night

- **Version 16 of execution:** a lookup resolves a description on the board: "the last two", "the green one". Before it, 16,864 of 51,633 conversations taught the policy to point at a node it is not shown.
- **Version 17:** the list of words the policy is shown, made again (2,111 words). The list of 23 December lacked "undo", "redo", "reverse", "clear": "Undo." and "Redo." were one input.
- **Version 18, no model yet** (`697d3e1`, `770405e`): the list is made with the rows of a fit and travels in the archive; a fit does not start on a list that is not that of today. Outside the names, 3,453 words. Inside a nominal, where the names stand, only the 1,019 words of the tools and none taken from the requests: the reading decides (owner, 24 and 26 December). Of the nominals that open with "a", "the", "my" or a count, 96 of 100 are no name, and the policy sees those words. A first trial of this rule on 24 December, on far less data, lost 18 of 261 drawings.
- **Nodes told by their arrow** (`30bd8f0`): "the one before X", "whoever X passes things to" are resolved from the arrows on the board, whatever the verb. Of the development requests that need it 1 of 20 succeeded, so round 15 was written for it.
- **Clearing rule** (`077a9cf`, fault 1 of the review): "off", "over", "fresh" and "replace" no longer allow the drawing to be cleared. All 584 taught clearing messages hold another word of clearing.
- **`check-batch.py`** reads every case set (`cc4be08`). It found one sentence of `othertools/outside` (u009) in the training data since an earlier day; it is out of every fit from `v36` on.

## Known wrong

- In D "Redo." may undo and a second "Undo." may redo: the fault that version 17 addresses.
- Unasked deletions: 13 nodes on the hidden sets with D, 14 with A; 7 of the 13 came from the clearing fault. The page asks the visitor before every deletion.
- Wrong steps on changes to a drawing: 12 with D, 8 with A. Not read yet.
- "The same again for X": 0 of 20; it needs an operation that does not exist.
- `conv-n` and `conv-9c`, deletions said softly, stay out of every fit. The rows of `old7` were not built again.

## Data and tools

Batch `starts162`: 56,828 written requests and conversations. Round 15, 04:01 to 04:16: 3,818 conversations, 4,743 messages, on the ends of arrows that are not said by name. Round 14: 5,672 conversations, 9,694 messages, 5,273 by Sonnet 5.6 and 4,421 by Haiku 5.5. Reader: the end of a line now divides two names. 344 tests, audit passes.
