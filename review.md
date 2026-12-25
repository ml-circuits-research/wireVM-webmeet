# Current review · 25 December 2026, 03:45 (short pass)

Only the current review is kept here. A short review comes every three hours (owner, 24 Dec 21:21); a full one comes when he asks. The full review of 24 Dec 21:08 is commit `de975ab`.

**Analysed:** wireVM-webmeet `e9f60c3` (02:05), nlu-demo `6b0471e` (2.2.170, live at 01:59), sop-llm-dataset `947c3df3` (unchanged). Model on the page and in the review slot: `ee5c6c11…`. Run: five hidden sets on the loader path, tools of `e9f60c3`, execution version 10, with receipts. 587 turns.

## Measured on the hidden sets

| | 2.1.169 | 2.2.170 |
| --- | --- | --- |
| Negations, 72 cases: exact · the excluded change is made | 30 · 6 | 38 · 7 |
| Negations: asked changes done, of 112 | 35 | **46** |
| "All … except X": asked changes done, of 50 | 1 | 7 |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 164 / 34 / 6 · 19 | 168 / 30 / 6 · **34** |
| Deletions: asked ones done, of 58 | 34 | 39 |
| Layout: asked layout done, of 56 | 22 | 18 |
| Lists, 60 cases: exact · extra nodes | 24 · 53 | 27 · 40 |
| Series, 15 cases: exact | 11 | 9 |
| All five sets: nodes that had to stay and are gone · cases | 14 · 12 | **18** · 11 |
| Turns with four or more identical change calls in a row | 0 | **11** |

## What is off

1. **Runs of one call a node now fire where nobody asked.** 2.0.167 and 2.1.169 made no such run. 2.2.170 makes 11 in 587 turns.
   - 2 runs do what the message asks: 7 asked changes, both in "all … except X".
   - 3 runs change nothing.
   - 6 runs are unasked. Two are deletions: 5 nodes of 5 and 4 nodes of 7 are gone. Four are settings: 21 unasked changes of colour, shape or size.
   - The 6 unasked runs answer these kinds of message: a layout of the whole drawing (3), a layout in a figure the tool does not know (1), a question about the drawing (2).
   - In all 6 the lookup before the run returned every node of the drawing (5 to 10 matches; status "missing" in 3, "ambiguous" in 3).
   - On the 3 whole-drawing layouts the run sets a shape on 6 nodes (2 cases) or a size on 4 nodes (1 case); no layout call follows. This is the fall of the layout line above.
   - The receipts of the 9 deletions carry no rule.
   - The page asks before a deletion. It does not ask before a setting.
2. The filters of 00:55 and 01:51 fire 0 times on the hidden layout set. The two cases of 00:30 still delete one node each. Their call orders are: (a) layout of all nodes, lookup of one named node, delete; (b) lookup, copy, lookup, copy, lookup, delete. Neither is "looked up before the layout and not after".
3. On a layout request the Auto-draw box is switched in 2 turns (0 before).

## What seems useful (you decide)

- Pass a run of deletions over an all-nodes lookup through the filter that a clearing already has ("the message does not ask to clear").
- Before one operation on a whole lookup result is built: the unasked runs above would then change every node, not five or six.

## Correction

The review of 00:30 did not ask that the parameter book stop growing. It gave a count. The owner allows word lists in tools where they help (24 Dec 04:45); his condition is that they do not explode. The book is unchanged since 00:30.

## Request

None.
