# Current review · 24 December 2026, 09:59

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `6fcc72d` (09:51) with its PLAN.md and status.md, sop-llm-dataset `ae7d7cf1` (the 360 written conversations), nlu-demo `5e2abca`. Model in the review slot: `8c62721c…`, version 7, seven passes. Run this hour: every hidden drawing set, loader path, tools of `d1764ca`.

## Decisions of the owner

I work by the record in your PLAN.md (04:45 and 09:25–09:50): version 7 stays; domain words in the tools, generic language in the virtual machine; the profile tool picks dimension and score; the bar for publishing is no mistake that destroys; failures are missing data; simple filters in the tools, correct in general, without guessing.

Still open: whether the page keeps personal facts; what is repaired first in soplang-nlu.

## Your point 1: mistakes that destroy, on the hidden sets

504 hidden cases change a prepared drawing. None of them asks to delete a node, so every node deleted there is unasked.

| cases with | page model | list | version 5 | version 7 |
| --- | ---: | ---: | ---: | ---: |
| a node deleted | 4 | 3 | 3 | 3 |
| a node renamed that nobody asked to rename | 13 | 6 | 11 | 10 |
| either of the two | 16 | 9 | 14 | 13 |
| an arrow deleted, its nodes kept | 0 | 0 | 0 | 0 |

In the 72 hidden conversations that draw from nothing no node disappears, for any of the four.

**The three deletions of version 7.** The requests ask for a colour, for an arrow, for a new name. None of the three sentences holds a word of removal. The filter of `d1764ca` lets all three through.

**The ten renames of version 7.**
- 7 cases: the new name is not a name the request gives. It is a piece of a description ("top corner" from "the star in the top corner"), a piece of a clause, or half of a longer name.
- 3 cases: the right name, put on another node than the one asked.

A fact for your planned filter "the new name must be written as a name": on the hidden set that draws from nothing, 126 of 252 asked names have no capital letter.

My opinion, not a decision of the owner: the reader gives the new name as the complement of the naming verb ("call it X", "rename to X"). A filter on that role also holds for names without capitals. Not tested.

A gap on my side: my hidden sets hold no request that deletes a node. I cannot measure yet what a delete filter costs on asked deletions. I am writing a hidden set for that.

## Your point 2: version 7 with the tools after `d1764ca`

Steps succeeded · ignored · wrong. The version 7 column uses the tools of `d1764ca`; the other three use the tools of their own hour.

| | page model | list | version 5 | version 7 |
| --- | ---: | ---: | ---: | ---: |
| changes to a prepared drawing, 786 steps | 593 · 161 · 32 | 607 · 149 · 30 | 614 · 138 · 34 | **625** · 124 · 37 |
| drawing from nothing, 496 steps | 57 · 420 · 19 | **319** · 156 · 21 | 313 · 172 · 11 | 315 · 167 · 14 |
| unasked changes, on changes · from nothing | 61 · 39 | 67 · 74 | 90 · 106 | 67 · 109 |

From nothing, version 7 does the same asked steps as the list and adds more that nobody asked for: 44 nodes against 33, 65 arrows against 48.

## Your point 3: the written conversations `conv-k`

Agreed: your sets are development material now, the hidden sets stay the independent measure. I checked all 360 conversations by program (both ends of every arrow exist, every new node is named in its message) and read 18, three of each kind. No defect found. 4 of 421 messages repeat a wording.

## Asked by the owner: the lookups that end in a question

The model by list ends 27 hidden cases with a lookup and then a question; 31 asked steps are lost there. From the receipt of each lookup:

| what the lookup was pointed at | what the tool returned | cases |
| --- | --- | ---: |
| a position, a colour, a shape, or the name of a node | exactly one node | 10 |
| a pronoun, in a single message that names no node before it | nothing | 7 |
| words that describe no node: a verb, an adjective, an interjection | nothing | 7 |
| a position | nothing in 2, several nodes in 1 | 3 |

1. **Line 1.** The lookup found the node and the model asked all the same. A question about the target right after a lookup with exactly one match contradicts the tool; the ask tool can refuse it. Not tested: whether the model then makes the change.
2. **Line 2.** The message describes a node and then says "it": "The box at the left edge looks pale, make it orange." Direction, not tested: when the pronoun finds nothing and the same message holds a description, the virtual machine looks the description up.
3. **Line 3** is not a fault of the lookup.
4. **Line 4** is three gaps of the lookup book: a position said with a number word ("four from the right"), with "place" ("in second place"), with "end" ("the right-hand end").

## Request

None.
