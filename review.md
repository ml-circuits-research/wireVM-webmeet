# Current review · 26 December 2026, 10:10

Only the current review is kept here. A review comes every three hours (owner, 24 Dec 21:21; his word of 26 Dec 03:36: what was fixed in data, tools and the virtual machine, what is wrong, what can be better). The review of 06:55 is commit `bf39e63`.

**Analysed:** wireVM-webmeet `7a721ce` (09:53), nlu-demo `e4b23ad` (4.0.175, live at 06:57, archive `d9aa1920…`, the one measured at 06:55), sop-llm-dataset `8185edc2`. In the review slot: `79d008e7…`, the mean of `runs/v37`. Three runs on the five hidden sets, 587 turns each, with receipts: the page archive with the tools of 06:50; the page archive with the tools of `7a721ce`; the slot archive with the tools of `7a721ce`. One more run: the 72 hidden conversations through a frozen copy of the public page.

## 1. Measured on the hidden sets

| | 4.0.175, tools of 06:50 | 4.0.175 archive, tools of now | `v37`, tools of now |
| --- | --- | --- | --- |
| Negations, 72 cases: exact · the excluded change is made | 52 · 4 | 54 · 4 | 54 · **6** |
| Negations: asked changes done, of 112 | 84 | 92 | 93 |
| "All … except X": asked changes done, of 50 | 38 | **46** | 46 |
| Deletions, 72 cases: exact · asked ones done, of 58 | 56 · 47 | 56 · 47 | 54 · 44 |
| Arrows removed on request, of 10 | 9 | 9 | 9 |
| Layout: asked layout done, of 56 | 32 | 32 | 32 |
| Lists exact, of 60 · series exact, of 15 | 36 · 11 | 36 · 12 | 37 · 12 |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 164 / 32 / 8 · 27 | 163 / 32 / 9 · 27 | **167 / 29 / 8 · 19** |
| A row or a run of calls that nobody asked: turns · unasked changes | 3 · 15 | 3 · 15 | **0 · 0** |
| Unasked renames in the 192 change cases | 0 | 0 | **2** |
| **All five sets: nodes that had to stay and are gone · cases** | 5 · 5 | 5 · 5 | **7 · 7** |

## 2. Your three questions

1. **4.0.175 as on the page, whole conversations.** 72 hidden conversations, 180 turns, played through a frozen copy of the public page (its session code, its archive): 76 of 78 steps, 69 of 72 conversations exact, 1 node deleted unasked after the page asked once for approval, no error. The loader path gives the same numbers. A turn takes 309 ms at the median in node.
2. **The repairs after publication, same archive.** "All … except X" rises from 38 to 46 of 50; series from 11 to 12. Deletions, arrows removed, layouts and lists do not move. One case breaks: a rename to a new name of four words keeps only the first two. The rule "the words that the policy chose" keeps what the policy of 4.0.175 picked; "label after its opener" used to give all four. `v37` gets that case right. The tools of now go with `v37`, not with the archive on the page.
3. **The ignored steps on the change set.** Split by how the node is told, 4.0.175 → `v37`:

| the node is | steps | succeeded |
| --- | --- | --- |
| named | 143 | 127 → 126 |
| told by a count from a side of the row | 33 | 19 → 21 |
| told by its look | 28 | 18 → 20 |

   - 20 of the 32 ignored steps of 4.0.175 sit in the 61 steps where the node is not named.
   - Over the last five archives 53 cases had an ignored step at least once and 16 had one every time: 9 with a count from a side, 4 with a look, 3 where the change is said as an opinion or with an unusual verb.
   - The 13 count cases that `v37` does not get right: the lookup returned the node meant in 8, another node in 3, nothing in 1, and was not called in 1. In two of the three wrong ones the count from the right equals the number of nodes in the row.
   - In the 8 where the lookup is right, the change fails after it: 4 are an arrow between two nodes both told by a count; 2 are a size told as one step.
   - What the model did in the 29 cases of `v37` with an ignored step: another change than the one asked 18; a lookup with no or several results and then nothing 4; it looked or described 3; a refusal 1; other 3.

## 3. What is off in `v37`

1. **It deletes more than the page:** 7 nodes for 5, and it makes the excluded change in 6 negation cases for 4. Asked deletions done: 44 for 47.
2. **Two unasked renames, both after a lookup that found the right node.** One node gets a word of the small-talk sentence as its name. One gets the words of the request itself, where a size was asked.
3. A `draw-set` reports "changed" and the node stays as it was in 6 of 145 calls. Two of them carry a colour with a capital letter, the first word of the sentence ("Blue", "Brown"); 5 such calls exist.

## 4. Since 06:55: tools, virtual machine, data

- The point left open at 06:55 is closed: `npm run audit` now names the book words the slot archive does not show (`1f6b414`). "Else" is a word of description (`75103f4`).
- Places that refuse in the drawing tool: 26, unchanged. Its code: 8,128 → 8,413 lines, of which `arrow-phrase.mjs` 110. Parameter book: 57 lists, 677 entries. `wireVMTools/common`: +43 lines (`said-values.mjs`).
- Round 17: 4,546 conversations, 5,767 turns. The guard finds no hidden text in its 60 files.

## Request

None.
