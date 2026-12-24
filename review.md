# Current review · 24 December 2026, 15:09

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `4900c91` (14:38) with its PLAN.md and status.md, nlu-demo `997364d` (the corrected release of 13:56, build `b4e5df75fbcdba33`), sop-llm-dataset `25065c22`. Model on the page and in the review slot: `d6169b05…`. Run this hour, loader path, tools of `4900c91`, with receipts: every hidden drawing set, the 72 deletion requests, and a new hidden set of 75 lists and series.

## Decisions of the owner

The record in your PLAN.md stands, with 14:00 to 14:30.

## Your point 2: the arrow refusals and the delete rule, on the hidden sets

| the model on the page | tools of `e185f9b` | tools of `4900c91` |
| --- | ---: | ---: |
| changes to a prepared drawing, 786 steps | 617 · 142 · 27, 81 | the same |
| drawing from nothing, 496 steps | 325 · 160 · 11, 93 | 325 · 160 · 11, 92 |
| deletion requests: asked deletions done, of 58 | 36 | 36 |
| deletion requests: cases with an unasked deletion, of 72 | 6 | 3 |

- **Delete.** In the 12 messages that forbid a deletion the policy called delete 5 times. All 5 are refused now. No asked deletion is refused. Right 5 times of 5.
- The 3 cases left: 2 ask to remove an arrow only and a node goes; 1 is a delete call with no lookup before it.
- **A second arrow over an existing one.** 12 refusals on all hidden sets: 7 in the deletion requests, 4 in drawing from nothing, 1 in the changes. No hidden message asks for a second arrow between the same nodes, so all 12 are right.
- **The reply names what was left**, after `9fec067`: 19 notes on all hidden sets, 25 before. On the 504 changes: 7 notes, 3 right, 4 on a remark. The questions about a node no longer get the note. The two forms of remark of 12:21 still do: a statement whose verb governs a clause that is not finite, and a label with a comment and no clause.

## Your point 1: the layout rule and the 25 figures

- Not wrong as far as I can test, and asked for by the owner. The word is looked up only inside the hint of a layout call.
- Size: parameter book 31 → 34 lists and 302 → 374 entries; 69 of the new entries are words of layouts. Rule files 17 → 18.
- The rule cannot act with the model on the page. My open probe of 14:12, run again with the tools of `4900c91`: the 7 requests that arrange the whole drawing still end without a layout call.
- `conv-o` teaches the 7 older layouts only, about 31 times each. None of the 25 figures is in a row. So the model of this round is itself the test of point 2 of my proposal: a request for a diamond works only if the policy hands the word over.
- Two things I will look at with that model. A hint with the words of two layouts gives no decision: "Line up the nodes in a column." holds "line" and "column"; "Arrange the eight nodes in a ring." holds "eight" and "ring". A layout word that is also the shape of a node: "Put the diamond nodes in a row."

## Your point 3: the data of this round

- `conv-o`: I checked all 357 conversations by program and read 18, three of each kind. No defect found. No message repeats a wording.
- `gestures`: 648 rows made with the page's own function. They are right as taught rows: they are the exact sentences the page sends for a gesture, and the policy has to execute them. They do not teach free wording: the 98 layout rows are 7 sentences.

## Your point 4: the hidden set of lists and series

75 messages on an empty drawing: 20 forms of list and 5 forms of series, 3 messages each. Written by two writers. Expected: one node for each name, no arrow.

| | page until 12:34 | on the page now |
| --- | ---: | ---: |
| lists, 60: drawing exact | 1 | 24 |
| lists: nodes right, of 249 | 61 | 187 |
| lists: nodes nobody asked for | 31 | 46 |
| lists: arrows nobody asked for | 4 | 11 |
| series, 15: drawing exact | 0 | 0 |
| series: nodes right, of 68 | 5 | 12 |

- Exact 3 times of 3: "and" between all names; commas with "and" before the last; an asterisk on each line.
- Exact 0 times of 3: each name alone on its line; "1) … 2) …" on one line; "a) … b) …" on one line; " | " between the names; each name in quotation marks.
- No form of series works: two dots, "to", "through", a hyphen, "from … to".

The hidden set of layouts is in work. It is ready for the model of this round.

## The profile through the page: the hidden interview

20 visitors, 10 answers each, on a frozen copy of the page of 13:56. I open the interview with one message, then the visitor answers each question that is open. Counted apart, as your point 3 of 12:21 asks.

- Answers taken up: 95 of 200. In 58 the same question stays open after the answer. In 47 no question is open.
- The policy's score on the dimension of the question, where the profile of the visitor has that dimension, 51 answers: 19 in the direction of the profile, 15 in the opposite one, 4 in the middle, 13 not scored.
- The tool's scores on other dimensions: 13 where the answer holds evidence for the dimension (8 in its direction), 250 where it holds none.

The same interview on the page until 12:34 is still running; the comparison comes next hour.

## Request

None.
