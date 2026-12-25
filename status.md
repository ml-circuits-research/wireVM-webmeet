# Status · 25 December 2026, 17:26

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 3.0.174**, on the page since 25 December, 15:33 (nlu-demo `27fc6678`, tag `webmeet-3.0.174`, build `704ab24696ac512d`, tools of `424a1ad`). Versions are major.minor.build, the build number a counter that goes on from 162. Its archive is `998e4f0d616f5e5a…`, version 14 of execution, and stands in the review slot `models/review/candidate.zip`: the second pass of `runs/v23` (`8e93c210ac1cf693…`) given version 14 byte for byte. Two passes at step 0.00006 from `ee5c6c11` (the tensors of 2.2.170), job `starts162-whole-three`, seed 731, `without=n:9c`, on `runs/allk2/old7`, `runs/v23/data` (every written file to `conv-10*`, built in one build with the tools of `756d756`) and `runs/v23/data11` (`conv-11*`): 378,118 rows trained.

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
- References (71 of 160 whole), wordings no fit saw (124 of 261), lists with bullet lines, a time said without a preposition becomes a node.

## Fits of the evening

| | 3.0.174 (`v23` pass 2) | `v26` pass 2, control | `v25` pass 1, marks, trial |
| --- | ---: | ---: | ---: |
| data | to `conv-11*` | the same without `conv-11*` | adds `conv-12*`, `conv-13*`; one pass from `v23` pass 3 |
| whole drawings, of 1,049 | 649 | 643 | 586 |
| a node that should stay is gone | 15 | 9 | 15 |
| the fit's own test: unseen wordings, of 3,000 | 1,840 | 1,892 (pass 3: 1,900) | 1,758 |
| story messages that reach the profile, of 110 | 9 | 18 | 11 |

Queued on the GPU, one at a time: `runs/v28` (`gpu-b793350a17bf`, running since 17:21: marks on keys, three passes from `ee5c6c11` on `old7`, `v23/data`, `v23/data11b`, `v24/data12b`, `v24/data14b`, `v24/data16`, `without=n:9c`); `runs/v29`, the same data without marks; `runs/v27`, marks on the data of `v26`, the clean pair.

## Data

Batch `starts162` holds 15,989 written requests and conversations; 9,739 were written today by Opus 5.5 in twelve rounds, each with the text given to the writer in `briefs/`. `conv-n` and `conv-9c` (deletions said softly) are left out of every fit: with either, a fit deletes nodes nobody asked to delete. The builder keeps a deletion only where the message says it (`756d756`).

**In real voices.** `conv-12*` to `conv-15*` (4,091 after 230 were left out for sharing five words in a row with a voice line): each call got 36 real requests to assistants from ten public corpora as models of voice, read from `webmeet-dataset/corpus-annotations/train`. The review of 16:05 asked about the rules on sources and on real people; the owner answered at 16:46: any source that fits may inspire the wording, approval is needed only for a source with an unusual licence used whole. The rule stands in `AGENTS.md` and `SOURCES.md`. `conv-16*` (157): questions about the state of the drawing that sound like orders. The fit counts the decisions of a row in the size of a step since the first fit on the long rows ran out of GPU memory (`a95bbfc`).

## Speed

The staged page, headless Chromium: a reply waits 0.56 s in the median and 1.2 s at most; with the processor slowed six times, as on a phone, 2.1 s and 3.9 s. A message of six sentences: 0.76 s for the reading of syntax, about 1 s for the policy. In the policy the WebAssembly kernel, already vectorised, takes 45 in a hundred, a loop of attention in JavaScript 24, other JavaScript loops 15. **Every step of a request walks the whole sequence again**, since a call sends a message back to the wires it points at: 1,676 positions for about 500 new ones on that message; the cache of earlier steps saves 17 in a hundred. Keeping the earlier positions without a fit is three times faster and wrong (129 whole drawings of 1,049 for 649). A variant in which the calls mark the keys of what they point at and send nothing back into the sequence is written at training and on the page (`99170d2`) and was tried for one pass (`runs/v25`, from `runs/v23` pass 3): the calls of all 1,349 development cases are the same with incremental steps and with full recomputation; a second step of a part takes 9 ms for 250. On the staged page with the processor slowed six times a reply waits 2.3 s in the median and 4.8 s at most, for 3.3 s and 11.3 s with 3.0.174 measured in the same minutes. Its accuracy after that one pass is in the table above; the fit on all the data is running. The reading of syntax is a third to a half of the wait; its vector operations run as JavaScript loops in soplang-nlu, measured there in `known-failures.md` and not changed.

## Tools since the morning

The loop over a set of nodes moved into the virtual machine; two rules removed that refused nothing on any measured set (the deletion after a layout, "a question changes nothing"); a plural shape read by a second node of a message; the word library `soplang-nlu/lib/words`, which stands alone, with a checked copy in `wireVMTools/common/words` that no tool uses yet; `docs/index.html` and `docs/ro.html` describe the drawing demo and the target for sets of nodes. 313 tests pass, audit passes.
