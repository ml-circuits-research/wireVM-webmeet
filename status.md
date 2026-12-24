# Status · 24 December 2026, 14:30

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page since 13:56:** wireVSS `starts162`, build `b4e5df75fbcdba33` (nlu-demo `997364da`, tag `webmeet-2026-12-24.1`): archive `d6169b05…` with the drawing tools of `a910e8b`. The first build of the day, `aded7f6abce5fe43`, went out at 12:34 at the owner's request, before the sealed table; the table followed at 13:41. Both builds were opened on the public site in headless Chromium: drawing and Knowledge answer, no page error.

**The archive:** version 7 of execution, rows of every kind with `conv-k` and `conv-m`, 253,806 rows, from the joint archive of `repair112`, seed 731, three passes at step 0.00015 and four at 0.00008. It is also in the review slot, `models/review/candidate.zip`.

## Measured

Development sets of `starts162`, loader path, tools of the page. Score = steps succeeded minus steps wrong, of 100.

| | `repair112`, page until 12:34 | on the page |
| --- | ---: | ---: |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 10 · 19 · 11 · 30 · 4 · 82 | 84 · 67 · 53 · 55 · 52 · 81 |
| whole drawings, of 1,349 | 436 | 878 |
| a node that should stay is deleted or renamed, of 1,049 cases | 42 | 11 |
| Knowledge, single questions, of 215 | 209 | 215 |
| Knowledge mixed with personal facts, of 124 turns | 108 | 76 |
| earlier transfer suite, of 144 | 97 | 122 |
| hidden sets of the review, 13:41: steps succeeded of 786 changes · of 496 from nothing | 593 · 57 | 617 · 325 |
| hidden sets: whole drawings of 504 · cases with a node deleted unasked · renamed unasked | 338 · 4 · 13 | 361 · 3 · 13 |

Of the steps the policy does, 83 of 100 are right on four sets, 94 on taught wordings and on changes. Acting only where the lowest probability of a part's decisions is 0.9 or more: 92 of 100, at half of the right steps.

**The final fit is not published.** The same with `conv-n`, the repaired request and without 1,121 pieces that aim at a node they neither name nor point at, seven passes: scores 81 · 67 · 54 · 40 · 49 · 85, whole 860, a node lost in 21 cases against 11, Knowledge with personal facts 124 of 124. Two fits that differ by 2 of 100 rows differ this much: part of every result is the fit.

## What the page cannot do, found after the release

Run in Chromium on the public build and on the build of 23 December.

| | 23 December | now |
| --- | --- | --- |
| "layout tree", "Arrange the nodes in a ring", "Show it as a tree" | no layout | no layout; the last renames a node "tree" |
| the layout buttons of the board (the page sends "Arrange all nodes in …" through the policy) | flow only | none |
| a drag (the page sends "Move X 120 pixels to the right and 40 pixels down") | first half | refused |
| "Label the arrow from A to B as …" | renames a node | refused rename |
| the ten replay stories: nodes · arrows · labelled arrows at the end, summed | 21 · 4 · 0 | 67 · 45 · 0 |
| stories with a node that no drawing line names ("thick fog", "him", "his mates") | 4 of 10 | 10 of 10 |

Cause in the rows: 141 of 271,112 taught rows hold a layout, all of one family and 24 for the whole drawing; 215 hold a move, shift or stretch; none labels an arrow; none of batch `starts162` holds any of these. An arrow without a label could not be looked up at all.

## Tools since the first build

- **An arrow already there, or one the request removes, is refused** and the reply says so; "a second arrow" is still drawn. All 86,646 taught rows with an arrow unchanged.
- **Delete**: "it keeps crashing" no longer reads as "it stays" (a defect of the first build); "but it stays" and "this one stays" hold beside another node. All 14,463 taught rows with a deletion unchanged.
- **The reply** does not say "I did nothing for X" after a remark or a question about X.
- **Layout by the word of the message** (`7f77da7`, not on the page): the layout tool looks up "circle", "stack", "left-to-right" in its book, as a colour is looked up; the seven layouts of the editor.
- **An arrow found by its ends** (`7f77da7`, not on the page): "the arrow from Kiln to Crating". 48,534 taught rows with a lookup and a word for an arrow unchanged.
- Parameter book: 35 lists.

## In work

- **Rows** (sop-llm-dataset `84671008`): `conv-o`, 357 conversations by Opus 5.5 in six kinds (a layout alone, a drawing with its layout, a story with drawing lines, a layout with edits, words on an arrow, a move by pixels); `gestures`, 648 conversations made with the page's own function for the sentence of a gesture.
- **On the GPU after the data is built:** the archive of the page goes on for three passes at step 0.00008 with every earlier row and the rows of batch `starts162` with these files. Then the six sets, the earlier suites, the replay stories and the layout and gesture requests through a staged page.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 5,054 written requests and conversations.
