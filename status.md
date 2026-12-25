# Status · 26 December 2026, 00:32

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 3.0.174**, on the page since 25 December, 15:33 (nlu-demo `27fc6678`, tag `webmeet-3.0.174`, build `704ab24696ac512d`, tools of `424a1ad`). Versions are major.minor.build, the build number a counter that goes on from 162. Its archive is `998e4f0d616f5e5a…`, version 14 of execution, the second pass of `runs/v23` (`8e93c210ac1cf693…`) given version 14 byte for byte. Two passes at step 0.00006 from `ee5c6c11` (the tensors of 2.2.170), job `starts162-whole-three`, seed 731, `without=n:9c`, on `runs/allk2/old7`, `runs/v23/data` (every written file to `conv-10*`, built in one build with the tools of `756d756`) and `runs/v23/data11` (`conv-11*`): 378,118 rows trained.

**In the review slot, being prepared as 3.1.175:** `models/review/candidate.zip` = `05850f822b2ab21a…`, the mean of the weights of the three passes of `runs/v31` (`mean.py`, `f7b38ddd48a96670…`) given version 14. Three passes at step 0.00006 from `v29` pass 3 (`04517993f41e4ae4…`), job `starts162-whole-list`, seed 731, `without=n:9c`, on `old7`, `v23/data`, `v23/data11b`, `v24/data12b`, `v24/data14b`, `v24/data16`, `v30/dataA`, `v30/dataB`.

## What the versions of execution add

- **12, 13:** the policy is shown the words of the box Auto-draw; a lookup of all of a kind gives a row of nodes and one edit takes the row. The loop over the row is the virtual machine's (`wireVMTools/common/sets.mjs`).
- **14:** a question about the drawing is answered in sentences (one node read out, the drawing read out, a count), and "an" before a vowel. The menu is that of 13.

## Measured

Development material, loader path, tools of the day of each archive. The hidden sets of the review, 16:05, for 3.0.174 against the candidate of 12:55: "all … except X" 34 of 50 asked changes done (25); negations 48 of 72 exact (45), 78 of 112 asked changes (67); asked deletions done 40 of 58 (33); layouts 21 of 56 (23); lists exact 26 of 60 (23) with 29 unasked arrows (14); changes to a drawing 161 of 204 steps right, 8 wrong, 33 unasked (164, 4, 26); **nodes that had to stay and are gone 14 in 12 cases (11 in 10; 9 before)**; three calls take a row where one node or a layout is asked, 23 unasked changes; plain questions change nothing in 50 turns.

| | 2.2.173 | `v18` pass 2 | `v21` pass 2 | **3.0.174** |
| --- | ---: | ---: | ---: | ---: |
| written files in the fit | to `conv-2*` | to `conv-5*` | to `conv-7*` | to `conv-11*` |
| whole drawings, of 1,049 | 621 | 622 | 640 | **649** |
| taught wordings · new requests · references · two messages · wordings no fit saw | 219 · 133 · 68 · 90 · 111 | 220 · 137 · 65 · 86 · 114 | 222 · 134 · 74 · 93 · 117 | 225 · 136 · 71 · 93 · 124 |
| edits of a drawing, of 300 | 267 | 267 | 270 | 272 |
| the fit's own test: other names · unseen wordings, of 3,000 | 2,211 · 1,623 | 2,617 · 1,773 | 2,558 · 1,786 | 2,609 · **1,840** |
| a node that should stay is gone: all · by a deletion call | 12 | 14 · 9 | 16 · 14 | 15 · 10 |
| negations, 89 conversations: exact · the excluded change made | 43 · 7 | 50 · 8 | 50 · 10 | 48 · 12 |
| sketches done, of 80 | 48 | 55 | 53 | 58 |
| the ten replay stories: nodes · arrows · a rename or deletion done | 125 · 123 · 0 | 133 · 129 · 0 | 132 · 132 · 0 | 139 · 142 · 0 |
| the same on the staged page · stories with a profile score | 129 · 123 · 9 | 136 · 131 · 8 | not staged | 137 · 139 · **4** |
| "all nodes", six requests on 10 nodes: every node changed | 0 | 5 | 5 | **6** |
| nodes given a shape said in the plural, of 30 | not run | 15 | 15 | **25** |
| the box Auto-draw by its name, 24 wordings | 11 | 21 | 20 | 21 |
| 24 questions of our own: answered by a look at the drawing · changed the drawing | not run | 19 · 1 | 19 · 1 | 20 · 1 |
| a second message that carries over the first ("Depot as well."), 10: deleted a node | 1 | 2 | 3 | 1 |

On the staged page, headless Chromium: no page error; "Make all nodes blue." changes all ten in two calls; with the box unticked 4 of 104 told messages draw; a node is dragged by touch; one message of the 110 of the stories is refused with an internal line. Speed there: a reply waits 0.56 s in the median and 1.2 s at most; with the processor slowed six times, as on a phone, 2.1 s and 3.9 s, about a third of it the reading of syntax and two thirds the policy.

## Known wrong in 3.0.174

- **The profile fills in fewer replay stories** where no question of the interview is open: 4 of 10 on the page for 8 or 9. Cause found: `conv-11*`, a person telling about themselves, had no profile labels, so a fit learned to draw such a sentence and not to score it. The control fit `runs/v26` without the file reaches the profile in 18 to 27 of 110 story messages for 9, and draws the owner's message of six sentences with two junk nodes in all three passes; with the file it is drawn as told. 472 of its 926 segments now carry labels (`overlay/teller.jsonl`), and its rows are built again (`runs/v23/data11b`).
- **Unasked deletions on the hidden sets** (review, 16:05): 14 nodes for 9. On the development sets the count moves between 9 and 22 from one fit to the next (`runs/v26` pass 2: 9; 3.0.174: 15).
- Three calls take a row of nodes where one node or a layout is asked (review): 23 unasked changes.
- "Turn auto-draw off." is not understood after some earlier messages, as in 2.2.173; on a fresh drawing it switches the box.
- "Is the whole thing in a ring?" arranges a ring; 157 written conversations for such questions are in the batch (`conv-16*`).
- References (71 of 160 whole), wordings no fit saw (124 of 261). Of those 261, 109 come out right with none of six fits; in 21 a name reaches the policy in no value ("paint shed" with paint read as a verb). Version 15 of execution (`wireVMTools/common/adjacent.mjs`) gives back 12 of the 25 names and stays off. Requests written with arrow signs come out as often as the others, 14 of 30.

## Fits of the evening

| | 3.0.174 | `v26` pass 2, control | **`v29` pass 3, in the slot** | `v28` pass 3, the fast variant |
| --- | ---: | ---: | ---: | ---: |
| data | to `conv-11*` | without `conv-11*` | to `conv-16*` | the same as `v29` |
| whole drawings, of 1,049 | 649 | 643 | 650 | 611 |
| edits of a drawing, of 300 | 272 | 271 | 275 | 271 |
| the fit's own test: unseen wordings, of 3,000 | 1,840 | 1,892 | 1,902 | 1,835 |
| a node that should stay is gone | 15 | 9 | 14 | 15 |
| negations, 89: exact · the excluded change made | 48 · 12 | 49 · 12 | 52 · 8 | 50 · 10 |
| story messages that reach the profile, of 110 | 9 | 18 | 32 | 32 |
| 24 questions of our own that changed the drawing | 1 | not run | 0 | 0 |

**The mass round.** `runs/v30`, the fast variant continued from `v28` pass 3 on the rows that Opus wrote (`v30/dataA`), one pass: on the same sample of 3,000 unseen wordings 1,970 right for 1,825 at its start; negations 55 of 89 exact for 50; whole drawings 608 for 611; a node lost by a deletion in 15 cases for 12, and 4 renames or deletions in the replay stories for 0. Cause found in the data: 357 conversations of the day take a node away without a word of removing ("{C} should go", "and {B}"). They are in `left-out.jsonl` and the builder refuses such a row since 22:53. That fit was stopped in its second pass.

**The fit on all the data**, `runs/v31`, the plain model on 638,646 rows, development material:

| | 3.0.174 | pass 1 | pass 2 | pass 3 | **mean of the three** |
| --- | ---: | ---: | ---: | ---: | ---: |
| whole drawings, of 1,049 | 649 | 663 | 660 | 666 | **672** |
| edits, of 300 | 272 | 278 | 277 | 275 | 274 |
| a node lost · by a deletion | 15 · 10 | 13 · 9 | 16 · 12 | 16 · 12 | 13 · 10 |
| negations, of 89, exact · excluded change made | 48 · 12 | 55 · 10 | 56 · 9 | 56 · 10 | 58 · 9 |
| story messages that reach the profile, of 110 | 9 | 18 | 21 | 29 | 23 |
| 24 questions that changed the drawing | 1 | 0 | 0 | 1 | 0 |
| unseen wordings of the fit's test, of 3,000 (1,947 at the start) | another draw | 2,100 | 2,110 | 2,123 | not run |

The mean against 3.0.174 case by case: 66 gained, 43 lost. It was chosen among five on these same sets. Running: `runs/v32`, the fast variant on the same rows (`gpu-c53a7bb073d1`), due about 02:00.

**The reader of syntax is faster** (soplang-nlu `83af0674`, package `b1cd04e9…`): 16,553 readings the same byte for byte; in Chromium 484 ms for 731 on messages of more than 45 words, 83 for 93 on story messages.

`v29` against 3.0.174 case by case on the 1,349 development cases: 56 gained, 52 lost, which is no difference; its gains are the profile, the questions and the wordings of the fit's own test. **The first 4,091 conversations in real voices did not move the development sets.** The fast variant (marks on keys, `v28`) costs 39 whole drawings of 1,049 on the same data; it answers in 2.3 s in the median and 4.8 s at most with the processor slowed six times, for 3.3 s and 11.3 s.

## Data

Batch `starts162` holds 47,338 written requests and conversations; about 41,000 were written today, each with the text given to the writer in `briefs/`. The last round, in volume (owner, 17:38: fifty thousand messages), is complete: 31,349 conversations, 53,210 messages, 50,640 of them distinct once names are replaced, through `voices.py`: 33,622 messages by Opus 5.5, 9,498 by Sonnet 5.6 (kinds that stand alone), 10,090 by Haiku 5.5 (kinds that lean on an earlier message); a blind comparison of 70 conversations each found the declared operations right in 69, 63 and 69. `conv-n` and `conv-9c` (deletions said softly) are left out of every fit: with either, a fit deletes nodes nobody asked to delete. The builder keeps a deletion only where the message says it (`756d756`).

**In real voices.** `conv-12*` to `conv-15*` (4,091 after 230 were left out for sharing five words in a row with a voice line): each call got 36 real requests to assistants from ten public corpora as models of voice, read from `webmeet-dataset/corpus-annotations/train`. The review of 16:05 asked about the rules on sources and on real people; the owner answered at 16:46: any source that fits may inspire the wording, approval is needed only for a source with an unusual licence used whole. The rule stands in `AGENTS.md` and `SOURCES.md`. `conv-16*` (157): questions about the state of the drawing that sound like orders. The fit counts the decisions of a row in the size of a step since the first fit on the long rows ran out of GPU memory (`a95bbfc`).

## Speed

The staged page, headless Chromium: a reply waits 0.56 s in the median and 1.2 s at most; with the processor slowed six times, as on a phone, 2.1 s and 3.9 s. A message of six sentences: 0.76 s for the reading of syntax, about 1 s for the policy. In the policy the WebAssembly kernel, already vectorised, takes 45 in a hundred, a loop of attention in JavaScript 24, other JavaScript loops 15. **Every step of a request walks the whole sequence again**, since a call sends a message back to the wires it points at: 1,676 positions for about 500 new ones on that message; the cache of earlier steps saves 17 in a hundred. Keeping the earlier positions without a fit is three times faster and wrong (129 whole drawings of 1,049 for 649). A variant in which the calls mark the keys of what they point at and send nothing back into the sequence is written at training and on the page (`99170d2`) and was tried for one pass (`runs/v25`, from `runs/v23` pass 3): the calls of all 1,349 development cases are the same with incremental steps and with full recomputation; a second step of a part takes 9 ms for 250. On the staged page with the processor slowed six times a reply waits 2.3 s in the median and 4.8 s at most, for 3.3 s and 11.3 s with 3.0.174 measured in the same minutes. Its accuracy after that one pass is in the table above; the fit on all the data is running. The reading of syntax is a third to a half of the wait; its vector operations run as JavaScript loops in soplang-nlu, measured there in `known-failures.md` and not changed.

## Tools since the morning

The loop over a set of nodes moved into the virtual machine; two rules removed that refused nothing on any measured set (the deletion after a layout, "a question changes nothing"); a plural shape read by a second node of a message; the word library `soplang-nlu/lib/words`, which stands alone, with a checked copy in `wireVMTools/common/words` that no tool uses yet; `docs/index.html` and `docs/ro.html` describe the drawing demo and the target for sets of nodes. 313 tests pass, audit passes.
