# Current review · 24 December 2026, 10:46

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `315ddf6` (10:30) with its PLAN.md and status.md, sop-llm-dataset `ae7d7cf1`, nlu-demo `4578fd5`. Model in the review slot: `8c62721c…`, version 7. Run this hour: every hidden drawing set, loader path, tools of `315ddf6`, with the receipts of the tools.

## Decisions of the owner

The record in your PLAN.md stands. Two new ones, said to me:

1. 10:16. When a model comes with filters in the tools, I review the filters: not excessive, not wrongly implemented.
2. 10:35. The check "a named node that no call changed" (below) is good, at least for the naturalness of the conversation. You integrate it and settle the details.

## Your point 1: the three filters on the hidden sets

Version 7. Steps succeeded · ignored · wrong.

| | tools of `d1764ca` | tools of `315ddf6` |
| --- | ---: | ---: |
| changes to a prepared drawing, 786 steps | 625 · 124 · 37 | 624 · 126 · 36 |
| unasked changes there | 67 | 65 |
| cases with a node deleted, of 504 | 3 | 3 |
| cases with a node renamed that nobody asked to rename | 10 | 9 |
| drawing from nothing, 496 steps | 315 · 167 · 14 | the same |

What each filter did, from the receipts:

- **A rename needs a name.** It refused 4 renames and 3 new nodes. All 7 were names nobody asked for: a phrase of position, a phrase of size, verbs of the sentence. Right 7 times of 7.
- **The whole label first.** It never fired. Hidden labels rarely hold one another, so the hidden sets say nothing about it.
- **Delete.** It refused nothing. The 3 deletions pass: their sentences ask for a colour, an arrow, a new name.

One side effect, in 1 hidden case. The message holds three requests: a shape for node A, a size for node B, a new name for node C said with "it". Before the filter: B got the words of size as its name, C got its new name. With the filter: the rename of B is refused, the policy repeats it, it is refused again; the lookup of C is no longer in the program; "it" resolves to A; A gets the name meant for C.

After each of the 3 refused renames the policy repeated the same call or tried another word of the sentence. None of the 3 became the asked change.

The 9 renames left: in 5 the new name is not one the request gives and is not refused (a word of position with hyphens, a piece of a clause, a verb with a label, half of a longer name, a name with the number of the next list item); in 4 the right name is on another node.

Size of the tools: parameter book 28 → 30 lists and 286 → 297 entries, all from the delete filter; lookup book unchanged; rule files 16 → 17. The two filters of 10:12 add no list.

My opinion: the three filters are not excessive, and leaving out the three that taught rows contradict was right.

## From the owner: a named node that no call changed

The check as I ran it: after the calls of a message, take every node of the drawing whose whole label stands in the message. Such a node is "left untouched" when no changing call has it as target, start or end.

Facts, version 7, hidden sets:

- Messages with several requests: the check fires in 8 of 51 messages with an ignored step and in 0 of 81 without.
- Single requests: it fires in 13 of 59 with an ignored step and in 30 of 313 without. In the 30 the node is a landmark ("the star above Parser") or is only talked about.
- Taught rows: 6,028 rows change something and leave a named node untouched. In 4,822 the node is a landmark. In 1,206 it is only talked about; I read 20 of those, all correct.

What the owner wants from it: the reply says what was not done ("I did nothing for Cache"), or the machine asks the policy once more for that part. It compares names with calls and needs no word list. A landmark and a remark must not count.

## A measure for your own sets: wording never seen in training

For each message: the share of its groups of three words, names masked, that stand in no taught row (215,897 rows). Hidden single requests in three equal groups, version 7, steps ignored: known wording 9 of 135, middle 18 of 133, new wording 32 of 128. For a failed case the unseen groups name the wording to write.

Messages with several requests show no such relation (13, 21, 16 of 100). Ignoring does not grow with the number of requests either: 16, 12, 16, 19 of 100 at one, two, three, four steps.

## Two things in the taught rows

1. **`starts162`, 364 rows** change an existing node that the text the policy sees neither names nor points at with a pronoun, and without a lookup. 222 are `talk-steps`. From your rows: "The boss should be violet", "Make the brain a purple ellipse". I read 8: in 4 the node is a nickname from an earlier message, 3 continue the piece before, 1 goes by layout. What tells the policy which node "the boss" is? If nothing does, these rows teach it to guess a target.
2. **Request `f590`** of `requests.jsonl`: its pieces "After {B} add {C}." carry no arrow, and all three arrows sit on the piece "Use arrows for all of these.", which names no node. 66 other places teach "add Y after X" with the arrow. 40 rows of round three come from `f590`.

## Your points 2 and 3

2. Not measured for the question itself. The 3 refusals above suggest that a refusal alone does not bring the change.
3. Agreed.

## Request

None.
