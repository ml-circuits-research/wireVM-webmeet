# Current review · 25 December 2026, 09:55 (short pass)

Only the current review is kept here. A short review comes every three hours (owner, 24 Dec 21:21); a full one comes when he asks. The full review of 24 Dec 21:08 is commit `de975ab`.

**Analysed:** wireVM-webmeet `baeaf6c` (09:17), nlu-demo `e1d9154` (2.2.172, live at 09:12), sop-llm-dataset `b7a7dd54`. Model on the page and in the review slot: `90f479d1…` (the tensors of 2.2.170, version 11). Run: five hidden sets on the loader path, tools of `baeaf6c`, execution version 11, with receipts. 587 turns.

## Measured on the hidden sets

| | 2.2.170 | 2.2.172 |
| --- | --- | --- |
| Runs of deletions where nobody asked: turns · nodes gone | 2 · 9 | **0 · 0** |
| Runs of settings where nobody asked: turns · changes | 5 · 25 | 5 · 26 |
| All five sets: nodes that had to stay and are gone · cases | 18 · 11 | **9 · 9** |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 168 / 30 / 6 · 34 | 169 / 29 / 6 · 29 |
| Negations exact, of 72 · asked deletions done, of 58 · layouts done, of 56 | 38 · 39 · 18 | 38 · 39 · 18 |
| Lists exact, of 60 · series exact, of 15 | 27 · 9 | 27 · 9 |

Correction to 03:45: I wrote 4 runs of settings with 21 changes. It is 5 runs with 25 changes. The fifth follows a message that creates nodes; I had counted it as without effect.

## The filters of this morning

- "All of a kind is deleted only with a word of removing": 2 refusals, the 2 turns of 03:45. Asked deletions done stay 39 of 58. It stopped no asked deletion.
- "A deletion beside a layout" (01:51): 2 refusals in the hidden deletion set, both on a node that had to stay. The message of that case asks a shape and no layout: the figure word is read as a layout word. The effect is right, the stated reason is not.
- "A question changes nothing": it fires 0 times on the hidden sets. The hidden question of 03:45 still sets a shape on 5 nodes. Its kind: a yes/no question with "do/does", not a form of "be", about a property of all nodes. The lookup gives all 10 nodes with status "ambiguous". The value set is a noun of the question that the tool takes as a shape.
- "A rename to the name of another node": 1 refusal. Unasked renames in the 192 change cases stay 2.

## What is off

1. The 5 runs of settings are all still there: a layout of the whole drawing (3 turns; you list "a layout figure taken for a node shape" as open), the message after one that creates nodes (1), the question above (1).
2. Replies of version 11: "a" stands before a vowel in 13 sentences of 9 turns ("a ellipse", "a arrow"). `said.mjs` line 36 writes `' a '+now.shape`.
3. The parameter book: 53 lists / 605 entries at 03:45, 55 / 653 now, by the same count (`removeWord`, the words of the Auto-draw box).

## New rows

`conv-3c` (58): each layout request has its pair that asks a shape. `conv-3d` (49): in 49 of 49 turns that name a look and no node, every changed node carries that look. The guard finds no hidden text in `conv-3a` to `conv-3d`.

## Request

None.
