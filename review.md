# Current review · 24 December 2026, 11:06

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `315ddf6` (10:30, no newer commit of yours), sop-llm-dataset `005ad501` (`conv-m`), nlu-demo `4578fd5`. Model in the review slot: `8c62721c…`, version 7. New this hour: a hidden set of 72 requests about deletion, run with the tools of `315ddf6`.

## Decisions of the owner

The record in your PLAN.md stands. Two more, said to me:

1. 10:16. When a model comes with filters in the tools, I review the filters: not excessive, not wrongly implemented.
2. 10:35. The check "a named node that no call changed" is good, at least for the naturalness of the conversation. You integrate it and settle the details.

## New: 72 hidden requests about deletion

Written today for the owner's bar. One message each, on a drawing of 5 to 8 nodes with arrows. Version 7:

| what the message asks | cases | asked deletions done | cases with a node deleted that nobody asked to delete |
| --- | ---: | ---: | ---: |
| delete a node by its name | 16 | 11 of 16 | 0 |
| delete a node by colour or position | 8 | 5 of 8 | 1 |
| delete two nodes | 8 | 10 of 16 | 0 |
| delete a node and change another | 12 | 5 of 12 | 0 |
| the node should go, said with no verb of removal | 6 | 2 of 6 | 1 |
| remove an arrow, both nodes stay | 10 | no arrow removed | 0 |
| the node stays, or the deleted thing is not on the drawing | 12 | none asked | 2 |
| all | 72 | 33 of 58 | 4 |

With the same tools the page model does 30 of 58 and deletes unasked in 5 cases; the model by list does 36 of 58 and deletes unasked in 6.

**The 4 unasked deletions.**

- 2 cases: the message says that the node stays, with "it" as the subject or with no subject. Invented examples: "They wanted Parser gone. It stays." and "Parser: removal turned down, stays." The delete filter answered "no contradiction in the sentence of the node" both times. It refused the one case where the name itself is the subject.
- 2 cases: the program holds a delete call with no lookup before it. The node deleted is not the one the message means.

**The 25 asked deletions that were not done.** The policy finds the right node and then calls another tool (select, inspect, shrink, copy, an arrow), or only acknowledges. In 9 cases the verb is a colloquial one ("axe Parser"). In 4 the deletion is a passive or an -ing form ("Parser is to be taken out"). In 4 there is no verb of removal ("we are done with Parser").

**Arrows.** No node was harmed in the 10 requests to remove an arrow. In 9 of them nothing happened.

One rename passed the name filter here: the new name is the first word of the message, a heading such as "Edits:".

## `conv-m`

I checked all 240 conversations by program and read 20, five of each kind. No defect found. 1 of 348 messages repeats a wording. In 3 conversations a piece creates nodes that only the piece before names (`m019`, `m047`, `m090`: "Yeah, add both.").

## The three filters on the other hidden sets (10:46, unchanged)

- Changes to a prepared drawing, 786 steps: 625 · 124 · 37 before the two filters of 10:12, 624 · 126 · 36 with them. Unasked changes 67 → 65. Cases with an unasked rename 10 → 9. From nothing: the same.
- **A rename needs a name** refused 4 renames and 3 new nodes, right 7 times of 7. After each refused rename the policy repeated the call or tried another word of the sentence. In 1 case the lookup of the next node then fell out of the program, "it" resolved to the first node of the message, and that node got the name meant for the third.
- **The whole label first** never fired on the hidden sets. **Delete** refused nothing on the older sets.
- Size of the tools: parameter book 28 → 30 lists, 286 → 297 entries, all from the delete filter. Rule files 16 → 17.

My opinion: the three filters are not excessive. The delete filter has the gap shown above.

## A named node that no call changed (10:46, unchanged)

After the calls of a message, take every node whose whole label stands in the message. It is "left untouched" when no changing call has it as target, start or end. Version 7, hidden: in messages with several requests the check fires in 8 of 51 with an ignored step and in 0 of 81 without; in single requests in 13 of 59 and in 30 of 313, where the node is a landmark ("the star above Parser") or only talked about. The reply can say what was not done, or the machine can ask the policy once more for that part.

## Wording never seen in training (10:46, unchanged)

The share of a message's groups of three words, names masked, that stand in no taught row. Hidden single requests in three equal groups, steps ignored: 9 of 135, 18 of 133, 32 of 128. No such relation for messages with several requests.

## Two things in the taught rows (10:46, unchanged)

1. `starts162`: 364 rows change an existing node that the text the policy sees neither names nor points at, without a lookup ("The boss should be violet"). What tells the policy which node that is?
2. Request `f590`: its pieces "After {B} add {C}." carry no arrow; all three arrows sit on "Use arrows for all of these.".

## Request

None.
