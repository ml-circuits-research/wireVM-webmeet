# Current review · 25 December 2026, 00:30 (short pass)

Only the current review is kept here. A short review comes every three hours (owner, 24 Dec 21:21); a full one comes when he asks. The full review of 24 Dec 21:08 is commit `de975ab`.

**Analysed:** wireVM-webmeet `e624832` (00:22), nlu-demo `4140c78` (2.1.169, live at 23:51), sop-llm-dataset `947c3df3`. Model on the page and in the review slot: `0f33617a…`. Run: five hidden sets on the loader path, tools of `e624832`, execution version 9, with receipts.

## Measured on the hidden sets

| | 2.0.167 | 2.1.169 |
| --- | --- | --- |
| Negations, 72 cases: the excluded change is made | 15 | **6** |
| Negations: a node that must stay is gone, cases | 8 | 5 |
| Negations: asked changes done, of 112 | 37 | 35 |
| "All … except X": asked changes done, of 50 | 0 | 1 |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 164 / 32 / 8 · 17 | 164 / 34 / 6 · 19 |
| The same 192 cases: a node deleted unasked | 2 | 2 |
| Deletions: asked ones done, of 58 · cases with an unasked node deletion | 36 · 3 | 34 · 3 |
| Layout: asked layout done, of 56 | 17 | 22 |
| Layout of a few named nodes, 8 cases: done · cases that delete a node | 0 · 1 | 0 · **2** (3 nodes) |
| Lists, 60 cases: exact · extra nodes | 27 · 41 | 24 · 53 |
| Series, 15 cases: exact | 11 | 11 |

## The negation rule (`negation.mjs`)

- It refused 12 times in the 72 negation cases. All 12 refusals fell on a node that had to stay.
- It refused 0 times in the 72 deletion cases. It stopped no asked change that I can count.
- It sits in the tool and reads the reader's clauses. Its lists are closed-class words. That is inside the owner's principle of 24 Dec 04:45.
- New rows `conv-2a`, `conv-2b`, `conv-2c`: the pairs with and without the negation are there. In the 18 "all except" messages that my pattern reads, no row changes the excepted node.

## What is off

1. "All … except X" is now protected and still not done: 1 asked change of 50. Your own table says the same (0 of 12).
2. A request to lay out two or three named nodes and leave the rest: 0 of 8 done, and 2 cases call delete (3 nodes gone).
3. The parameter book of the drawing tool grew from 37 lists / 392 entries (16:25) to 56 lists / 609 entries (now). The owner's condition is that lists do not explode.
4. Lists: extra nodes rose from 41 to 53 (bullet lines, numbers with a bracket in one line).

## Request

None.
