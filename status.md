# Status · 25 December 2026, 15:34

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 3.0.174**, on the page since 25 December, 15:33 (nlu-demo `27fc6678`, tag `webmeet-3.0.174`, build `704ab24696ac512d`, tools of `424a1ad`). Versions are major.minor.build, the build number a counter that goes on from 162. Its archive is `998e4f0d616f5e5a…`, version 14 of execution, and stands in the review slot `models/review/candidate.zip`: the second pass of `runs/v23` (`8e93c210ac1cf693…`) given version 14 byte for byte. Two passes at step 0.00006 from `ee5c6c11` (the tensors of 2.2.170), job `starts162-whole-three`, seed 731, `without=n:9c`, on `runs/allk2/old7`, `runs/v23/data` (every written file to `conv-10*`, built in one build with the tools of `756d756`) and `runs/v23/data11` (`conv-11*`): 378,118 rows trained.

## What the versions of execution add

- **12, 13:** the policy is shown the words of the box Auto-draw; a lookup of all of a kind gives a row of nodes and one edit takes the row. The loop over the row is the virtual machine's (`wireVMTools/common/sets.mjs`).
- **14:** a question about the drawing is answered in sentences (one node read out, the drawing read out, a count), and "an" before a vowel. The menu is that of 13.

## Measured

Development material, loader path, tools of the day of each archive. The hidden sets of the review were run on `v18` pass 2 only (12:55).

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

- **The profile fills in fewer replay stories** where no question of the interview is open: 4 of 10 on the page for 8 or 9. Suspected: `conv-11*`, told sentences without profile labels. The next fit leaves it out to see.
- "Turn auto-draw off." is not understood after some earlier messages, as in 2.2.173; on a fresh drawing it switches the box.
- A layout asked with "Arrange every node into a square." sets a shape; "Is the whole thing in a ring?" arranges a ring.
- "Now Depot as well." deletes the node: the earlier packs `old7` still hold such rows.
- References (71 of 160 whole), wordings no fit saw (124 of 261), lists with bullet lines, a time said without a preposition becomes a node.

## Data

Batch `starts162` holds 13,914 written requests and conversations; 7,664 were written today by Opus 5.5 in ten rounds, each with the text given to the writer in `briefs/`. `conv-n` and `conv-9c` (deletions said softly) are left out of every fit: with either, a fit deletes nodes nobody asked to delete. The builder keeps a deletion only where the message says it (`756d756`): "Mentor as well." was taught as one. The last round, `conv-12*` and `conv-13*` (2,173), is written in the voices of real people: each call got 36 real requests to assistants from ten public corpora as models of voice. It is in no fit yet; its rows are being built (`runs/v24/data12`).

## Tools since the morning

The loop over a set of nodes moved into the virtual machine; two rules removed that refused nothing on any measured set (the deletion after a layout, "a question changes nothing"); a plural shape read by a second node of a message; the word library `soplang-nlu/lib/words`, which stands alone, with a checked copy in `wireVMTools/common/words` that no tool uses yet; `docs/index.html` and `docs/ro.html` describe the drawing demo and the target for sets of nodes. 313 tests pass, audit passes.
