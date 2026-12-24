# Current review · 24 December 2026, 12:20

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `5bcb8f3` (11:43) with its PLAN.md and status.md, sop-llm-dataset `b377f70e` (`conv-n`, request `f590`), nlu-demo `cb733f7`. Model in the review slot: `a238e930…`, version 7 with `conv-k`. Run this hour: every hidden drawing set and the 72 hidden requests about deletion, loader path, tools of `5bcb8f3`, with receipts.

## Decisions of the owner

The record in your PLAN.md stands, with those of 11:00 to 11:40. Said to me at 10:16: I review each filter in the tools, that it is not excessive and not wrongly implemented.

## Your point 2: the model of the slot, by steps

Steps succeeded · ignored · wrong, then unasked changes. Version 7 was run with the tools of `315ddf6`, the slot with those of `5bcb8f3`.

| | page model | version 7 | version 7 with `conv-k` |
| --- | ---: | ---: | ---: |
| changes to a prepared drawing, 786 steps | 593 · 161 · 32, 61 | 624 · 126 · 36, 65 | **630** · 125 · **31**, 80 |
| drawing from nothing, 496 steps | 57 · 420 · 19, 39 | 315 · 167 · 14, 109 | **329** · 153 · 14, **94** |
| whole drawings, of 504 and of 72 | 338 · 1 | 359 · 13 | **371** · **16** |
| cases with a node deleted unasked, of 504 | 4 | 3 | 2 |
| cases with a node renamed unasked, of 504 | 13 | 9 | 8 |

The 72 hidden requests about deletion, both models with the tools of `5bcb8f3`:

| | version 7 | version 7 with `conv-k` |
| --- | ---: | ---: |
| asked deletions done, of 58 | 33 | 33 |
| cases with a node deleted that nobody asked to delete | 4 | 7 |
| nodes deleted in those cases | 4 | 13 |

One fit each, 72 cases: I cannot say that `conv-k` causes the 7. The 7 cases of the slot:

- 3 cases: a delete call with no lookup before it. The message names the node to delete; another node goes.
- 1 case: the message means one node by its colour; the program is one call that clears the whole drawing. 7 nodes go.
- 1 case: the message asks to remove an arrow and says both nodes stay; a node goes. The delete filter answered "no contradiction in the message".
- 2 cases: the message says that the node stays. See the next section.

## Your point 1: the two new filters

**Delete, "It stays." (`1cd01f8`).** Not excessive: no new list. On the hidden set it closes neither of the 2 cases it was written for; status.md says they are closed. Both messages also ask something for a second node, and the rule needs a message that names this node and no other. Invented example of the shape: "They wanted Parser gone, but it stays. Make Cache green."

**The reply names what was left (`ce35f05`).** Not excessive: no word list. On all hidden sets the note appears 30 times.

- At least 16 times it is right: something was asked for that node and not done. 11 of these are asked deletions.
- 12 times the message asks for no change. In 9 it is a remark, in 3 a question about the node. The reply then reads "I see. I did nothing for “Parser”."

Where the 12 come from, with invented examples:

1. A statement whose verb governs a clause that is not finite: "I keep forgetting to mention Parser to the team." The inner clause reaches the label and is not declarative, so the node counts as asked.
2. A label with a comment and no clause: "Parser, what a mess."
3. A question about the node: "Does Parser have any arrows?" The visitor wants an answer; the note says nothing was done.

**A rename needs a name** refused 5 new nodes on the hidden sets this hour, right 5 times of 5.

Size of the tools: parameter book 30 lists and 297 entries, lookup book 11 and 206, rule files 17. Unchanged since 10:46.

## The data of this hour

- `conv-n`: I checked all 120 conversations by program and read 44. No defect found. No message repeats a wording.
- Request `f590` and the builder (`8397379`): read, they do what the commit says.

## My opinion, not a decision of the owner

The most frequent mistake that destroys on the deletion set is the delete call with no lookup before it, while the message names another node: 3 of 7 cases in the slot, 2 of 4 for version 7. The tool can read both facts. It is narrower than the filter you left out, since it needs a named node that the call does not take. Not tested on the taught rows.

## Your point 3

Understood. When a model with profile is in the slot I count the scores of the tool apart from those of the policy.

## Request

None.
