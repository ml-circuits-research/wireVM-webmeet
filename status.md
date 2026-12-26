# Status · 26 December 2026, 03:26

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 3.0.174**, on the page since 25 December, 15:33 (nlu-demo `27fc6678`, tag `webmeet-3.0.174`, build `704ab24696ac512d`, tools of `424a1ad`). Versions are major.minor.build, the build number a counter that goes on from 162. Its archive is `998e4f0d616f5e5a…`, version 14 of execution: the second pass of `runs/v23` (`8e93c210ac1cf693…`), 378,118 rows.

**In the review slot, being prepared as 3.1.175:** `models/review/candidate.zip` = `05850f822b2ab21a…`, the mean of the weights of the three passes of `runs/v31` (`tools/simulation/starts162/mean.py`, `f7b38ddd48a96670…`) given version 14. Three passes at step 0.00006 from `v29` pass 3 (`04517993f41e4ae4…`), job `starts162-whole-list`, seed 731, `without=n:9c`, on `old7`, `v23/data`, `v23/data11b`, `v24/data12b`, `v24/data14b`, `v24/data16`, `v30/dataA`, `v30/dataB`: 638,646 rows.

## What the versions of execution add

- **12, 13:** the policy is shown the words of the box Auto-draw; a lookup of all of a kind gives a row of nodes and one edit takes the row. The loop over the row is the virtual machine's.
- **14:** a question about the drawing is answered in sentences, and "an" before a vowel. The menu and the input of the policy are those of 13, so an archive of 13 is advanced byte for byte.
- **16, under test:** a lookup resolves a description ("the last two", "the green one", "the others") on the board (`wireVMTools/diagram/parameters/described.mjs`). The menu and input are those of 14, the taught calls are not: it needs a fit.
- **17, being fitted:** 16 with the new list of words (`structure-words-17.json`).
- **15, off:** two words that stand side by side can be one name (`wireVMTools/common/adjacent.mjs`). It gives back 12 of 25 names lost and needs a fit.

## Measured

Development material, loader path, tools of the day. The passes of `v31` differ by a few cases in either direction; the mean was chosen among five on these same sets.

| | 2.2.173 | **3.0.174** | `v29` p3 | `v28` p3, fast | `v31` p1 · p2 · p3 | **mean, in the slot** |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| whole drawings, of 1,049 | 621 | 649 | 650 | 611 | 663 · 660 · 666 | **672** |
| edits of a drawing, of 300 | 267 | 272 | 275 | 271 | 278 · 277 · 275 | 274 |
| a node that should stay is gone: all | 12 | 15 | 14 | 15 | 13 · 16 · 16 | 13 |
| the same, by a deletion call | not split | 10 | 9 | 12 | 9 · 12 · 12 | 10 |
| negations, 89: exact | 43 | 48 | 52 | 50 | 55 · 56 · 56 | **58** |
| negations, 89: the excluded change made | 7 | 12 | 8 | 10 | 10 · 9 · 10 | 9 |
| story messages that reach the profile, of 110 | not run | 9 | 32 | 32 | 18 · 21 · 29 | 23 |
| 24 questions: changed the drawing | not run | 1 | 0 | 0 | 0 · 0 · 1 | 0 |
| the box Auto-draw by its name, 24 wordings | 11 | 21 | 21 | 22 | 24 · 24 · 24 | 24 |
| unseen wordings of the fit's test, of 3,000, first draw | 1,623 | 1,840 | 1,902 | 1,835 | another draw | not run |
| the same, second draw (1,947 at the start of `v31`) | not run | not run | 1,947 | not run | 2,100 · 2,110 · 2,123 | not run |

The mean against 3.0.174 case by case: 66 whole drawings gained, 43 lost. The hidden sets of the review have not been run on it. **`v28`** is the fast variant: the calls mark the keys of what they point at and send nothing back, so each step computes only its new positions. On the same data as `v29` it costs 39 whole drawings.

**The fast variant, `runs/v32`, is set aside:** pass 1 633 whole, 275 edits, 11 nodes lost; pass 2 629, 270, 17, of them 12 by a deletion call. Cancelled after pass 2.

**The night's fits**, with the tools and the reader of 26 December (version 16), each the mean of its passes unless a pass is named. The written messages are never trained on; their failures were read, so they are development material.

| | mean of `v31`, in the slot | mean of `v33` | `v34` pass 1 |
| --- | ---: | ---: | ---: |
| `othertools`, operations no earlier fit saw, 325: exact · a node destroyed | 14 · 40 | 193 · 17 | 203 · 19 |
| requests no tool serves, 40: refused as they should be | 0 | 17 | 17 |
| written messages kept out, 1,918: exact · a node destroyed | 1,510 · 37 | 1,501 · 32 | **1,548** · 34 |
| of these, the node is not named, 739: exact | 562 | 562 | **600** |
| whole drawings, of 1,049 | **675** | 663 | 659 |
| edits, of 300 | **275** | 267 | 271 |
| a node that should stay is gone · by a deletion call | 13 · 10 | **10 · 6** | 11 · 9 |

Weights halfway between `v31` and `v33` keep the drawings (678) and lose the operations (46 of 325); three quarters of the way 673 and 123. Neither is used.

## Running

- **`runs/v34`** (`gpu-5be215c81742`, since 02:44): from the mean of `v33`, with 16,864 conversations built again under version 16 (195,101 rows), whose node the message does not name. It is stopped after its second pass, about 03:42.
- **`runs/v35`** follows from that pass: **version 17**, the list of words made again. The list of 23 December did not hold "undo", "redo", "reverse", "clear", "erase", "flip", "arrange", "spiral": as verbs they reached the policy as one code for an unknown word, alone as a name, so "Undo." and "Redo." were one input. The new list, by the same rule from 53,010 requests, has 2,111 words, 1,248 of them new. Every folder but `old7` is packed again. Three passes, due about 05:15.

## Known wrong

- Ten development messages where a node is deleted that should stay. In four, 3.0.174 and all three passes do the same ("Colour the two of them green." after two names; "Remove the last two."). The page asks the visitor before any deletion.
- Unasked deletions on the hidden sets (review, 16:05, 3.0.174): 14 nodes, 9 before.
- References and wordings no fit saw stay the weak groups. Of 261 such requests 109 come out right with none of six fits; in 21 a name reaches the policy in no value.
- `conv-n` and `conv-9c` (deletions said softly) are out of every fit; 357 conversations of the last round without a word of removing are in `left-out.jsonl`, and the builder refuses such a row.

## Data

Batch `starts162` holds 53,010 written requests and conversations. Round 14 (01:15): 5,672 conversations, 9,694 messages, 5,273 by Sonnet 5.6 and 4,421 by Haiku 5.5, for undo, redo, clear, reverse, reconnect, swap, place, copy, sizes in figures, groups and help, and requests that no tool serves. None of these was in the 47,338 before. The rows of `runs/allk2/old7` were not built again with the repairs of 25 December.

## Speed

- **Reading of syntax** (soplang-nlu `83af0674`, package `b1cd04e9…`): 16,553 readings the same byte for byte. In Chromium 484 ms for 731 on messages of more than 45 words, 83 for 93 on story messages.
- **Whole wait**, 44 story messages, processor slowed six times, a fit running: 2.3 s in the median with either reader; two runs of one page differ by more than the reader gains.
- **Policy:** every step walks the whole sequence again, since a call sends a message back to the wires it points at. The fast variant answered in 2.3 s in the median and 4.8 s at most for 3.3 s and 11.3 s, measured in the same minutes.
- **Lines** (soplang-nlu `86808dec`, package `fff88f4e…`): the end of a line is now a boundary, so "Kiln -> Glaze" over "Glaze -> Oven" no longer gives a name "Glaze Glaze". Same circuits on 234 messages. The tables above were measured before it.

## Tools since 3.0.174

The question after a lookup that meets several arrows is asked (it was refused as malformed); "Unfinished program" and "Missing argument for question" are said as a sentence; a message that only notes something in the profile is answered. An arrow is found by the two nodes named; clearing accepts every form of its words; a request no tool serves is answered so. 338 tests and the audit pass.
