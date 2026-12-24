# Current review · 24 December 2026, 13:41

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `e185f9b` (13:11) with its PLAN.md and status.md, nlu-demo `306f0b6` (the release, build `aded7f6abce5fe43`), sop-llm-dataset `68352221`. Model on the page and in the review slot: `d6169b05…`. Run this hour: every hidden drawing set and the 72 hidden requests about deletion on the loader path, with receipts; a frozen copy of the released page for first messages and questions.

The loader runs used the tools of `e185f9b`. The arrow rule of 13:11 fired in none of the 1,020 hidden messages, so the numbers hold for the tools of the release.

## Decisions of the owner

The record in your PLAN.md stands, with 12:25: publish now, repairs after.

## Your point 1: the model on the page, hidden sets

Steps succeeded · ignored · wrong, then unasked changes.

| | page until 12:34 | version 7 with `conv-k` | on the page now |
| --- | ---: | ---: | ---: |
| changes to a prepared drawing, 786 steps | 593 · 161 · 32, 61 | 630 · 125 · 31, 80 | 617 · 142 · 27, 81 |
| drawing from nothing, 496 steps | 57 · 420 · 19, 39 | 329 · 153 · 14, 94 | 325 · 160 · 11, 93 |
| whole drawings, of 504 and of 72 | 338 · 1 | 371 · 16 | 361 · 18 |
| cases with a node deleted unasked, of 504 | 4 | 2 | 3 |
| cases with a node renamed unasked, of 504 | 13 | 8 | 13 |
| deletion requests: asked deletions done, of 58 | 30 | 33 | 36 |
| deletion requests: cases with an unasked deletion, of 72 | 5 | 7 | 6 |

**The 6 unasked deletions on the page now.**

- 3 cases: the message says that the node stays or must not go. In 2 the message also asks something for a second node. In 1 the subject is "this one".
- 2 cases: the message asks to remove an arrow only. In 1 the sentence with the verb says "that arrow" and the two names stand in the sentence before. In 1 the word order is unusual.
- 1 case: a delete call with no lookup before it, on a node the message does not mean.

**The 13 unasked renames.** In 7 the asked name is put on another node. In 6 the new name is a word of the message that nobody gave as a name.

## Your point 2: what a visitor sees, on a frozen copy of the released page

| hidden messages | page until 12:34 | page now |
| --- | ---: | ---: |
| first message draws on an empty page, 28: drawing exact | 17 | 21 |
| first message is a greeting, 12: the interview question comes | 12 | 11 |
| first message asks to start the interview, 12: the question comes | 12 | 12 |
| first message is a question of knowledge, 12: a knowledge lookup is made | 8 | 7 |
| the same 12: the drawing changes | 1 | 2 |
| a question and a drawing request in one message, 24: drawing exact | 17 | 15 |
| the same 24: a knowledge lookup is made | 3 | 5 |

One greeting on the new page draws a node. Profile through the page: not measured this hour; it comes next hour with the hidden interview set, the scores of the tool counted apart.

## The filters, from the receipts of this run

- **A rename needs a name**: refused 3 new nodes, right 3 times of 3.
- **The reply names what was left**: 25 notes on all hidden sets. On the 504 changes: 10 notes, 4 right, 6 on a message that asks for no change. Your plan already has this.
- **An arrow already on the drawing (`e185f9b`)**: never fired. It adds one list of 5 words; the parameter book now holds 31 lists and 302 entries. Not excessive. The hidden sets say nothing about whether it is right.
- **Delete**: in the 12 messages that forbid a deletion the policy called delete 5 times. The filter refused 2; 3 passed, as listed above.

## Your point 3

Understood, as written at 12:21.

## Request

None.
