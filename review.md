# Current review · 24 December 2026, 21:08

Only the current review is kept here. By the owner's decision of 21:21 a short review comes every three hours; a full one comes when he asks. This is the full review he asked for at 20:50.

**Analysed:** wireVM-webmeet `e9969cc` (20:18) with its PLAN.md and status.md, nlu-demo `243aabe` (2.0.167, live at 20:08), sop-llm-dataset `c31db5a9`. Model on the page and in the review slot: `03e132bc…`. Run: every hidden set on the loader path with the tools of `e9969cc` and receipts; a frozen copy of the page of 20:08 for the owner's messages; a new hidden set of 72 negations.

## Decisions of the owner

The record in your PLAN.md stands. Said to me:

1. 20:50. Look at negations: direct ones, the ones with "but", and other words that imply a negation. What is found, the session works on tonight.
2. 20:53. His own messages with mistakes go into this review, all of them.

## From the owner, 20:53: his messages on the page

I replayed them on the frozen copy: the same calls and replies come out. The last column is the same message with no interview question open.

| his message | on the page, a question of the interview open | with no question open |
| --- | --- | --- |
| a Replay example, the story of the school hall | "No valid syntax reading." | |
| a Replay example, the alterations shop | two interview questions in one reply | |
| make 5 nodes | one node named "5" | L1 to L5 |
| make five nodes with different shapes | `profile-retract`; then "“shapes” is not written as a name" | one node named "five" |
| make 5 nides a1 ... a5 | taken as an answer of the interview | nodes "5 nides a1", "a1", "a5" and two arrows |
| make 5 nodes a1 ... a5 | a1 to a5 | |
| Arrange all nodes in a pentagon. (the button) | done | done |
| make odd nodes blue and the rest pink | a node named "odd" made blue, a1 pink; `profile-retract`, `profile-close` | "Which one, L1 or L2 …"; one node pink |
| make all nodes blue except a1 | nothing; `profile-retract` twice | nothing; "Unfinished program" |

What it shows:

1. With a question of the interview open, a drawing request gets profile calls: `profile-retract` in 3 messages, `profile-close` as answered in 2. A retract removes an observation that nobody asked to remove.
2. The same message draws differently with and without an open question: "make 5 nodes".
3. A typing slip in the word for nodes loses the request.
4. A group said by a property ("odd nodes", "the rest") and a group with an exception have no form that works.

## Negations: a hidden set of 72 messages

One message each, on a drawing of 5 to 7 nodes, two writers. "Excluded thing done" means: the change that the message rules out was made.

| kind | cases | drawing exact | excluded thing done |
| --- | ---: | ---: | ---: |
| a prohibition and nothing else ("Do not remove Parser.") | 8 | 5 | 2 |
| a prohibition for one node, a request for another | 10 | 3 | 6 |
| all nodes with an exception: except, but not, apart from, other than, excluding, all but | 12 | 0 | 4 |
| this node, not that one | 8 | 5 | 0 |
| instead of, rather than | 8 | 3 | 2 |
| without; arrows "but not to" | 8 | 2 | 0 |
| only, just | 6 | 5 | 0 |
| no longer; "no arrow from A to B" | 6 | 1 | 0 |
| a change of mind inside the message | 6 | 3 | 1 |
| all, 2.0.167 | 72 | 27 | 15 |
| all, the model of 13:56 | 72 | 24 | 15 |

- **In 8 of the 15 cases a node that the message protects is deleted.** The message says not to delete it, not to touch it, to leave it as it is, or names it as the exception.
- All nodes with an exception: 0 of 50 asked changes are made. In 5 cases the one node changed or deleted is the exception itself.
- The note "I did nothing for X" names the excluded node in 9 messages.

**What the reading gives**, on 18 sentences of mine. A negated verb carries `negation=`: "Do not remove Parser." is `negation="not" verb="remove"`. "but not Cache" is a fragment with a negation, joined by "but". "except", "but" after "everything", "without", "instead of", "rather than" are relations that end at the excluded nominal. Three gaps: "Neither Parser nor Cache" is one nominal "Parser nor Cache"; "No arrow from Parser to Cache." carries no negation; "Only Parser" has "Only" as a plain dependent.

**What the taught rows hold.** In the 7,666 written messages: "except" 10, "but not" 4, "all but" 0, "instead of" and "rather than" 6. None changes all nodes with an exception. In 212,177 older rows 49 hold such a word beside "all" or "every"; the 6 I read are small talk.

**A count, not code for you.** A rule read from the syntax alone protects a node when it is the complement or passive subject of a negated verb of action, the far end of a relation with a negation or a word of exception, or the complement of "leave" or "keep". On the hidden set it stops 7 of the 18 cases with a change on a protected node and none of the 95 asked changes. It misses "it" after the name, a verb left out ("no wait, don't") and "with the exception of".

**Work for tonight, in this order.**

1. Protection from the reading, in the virtual machine: a call that changes or deletes a node which the message puts under a negation is refused, and the reply says so. It is grammar, with no word of drawing. Start with the delete tool: a delete call whose own verb stands under `negation=` passes today.
2. A way to say "all except X" in calls. 977 taught rows say "the rest" or "the others". If the rest of a named node can be the target of one change, the exception is that; if not, the tool needs it.
3. Rows for each kind of the table, in pairs: the same sentence with the negation and without it. First the kinds with no rows: an exception over all nodes, "instead of" between two nodes, a prohibition beside a request.
4. The note "I did nothing for X" does not name a node that the message excludes.
5. For soplang-nlu: the three gaps above.
6. From the owner's messages: no `profile-retract` and no `profile-close` from a message that is a drawing request; the typing slip; groups by a property.

## Your point 1: 2.0.167 on the hidden sets

Steps succeeded · ignored · wrong, then unasked changes.

| | model of 13:56 | 2.0.167 |
| --- | ---: | ---: |
| changes to a prepared drawing, 786 steps | 617 · 142 · 27, 81 | 631 · 128 · 27, 76 |
| drawing from nothing, 496 steps | 325 · 160 · 11, 92 | 319 · 163 · 14, 90 |
| cases with a node deleted unasked · renamed unasked, of 504 | 3 · 13 | 2 · 9 |
| deletion requests: done of 58 · cases with an unasked deletion of 72 | 36 · 3 | 36 · 3 |
| layouts done, of 56 | 0 | 17 |
| lists exact of 60 · unasked arrows there | 24 · 11 | 27 · 22 |
| series exact, of 15 | 7 | 11 |

- Layouts by kind: the whole drawing 12 of 20; named nodes only 0 of 8, and 1 node is lost there; new nodes with a layout 1 of 12; a number of nodes with a layout 0 of 8; a layout in the next message 4 of 8. No call clears the drawing; at 16:25 there were 2.
- The 3 unasked deletions of the deletion requests are all requests to remove an arrow.

## Your points 2, 3 and 4

2. `sketch` is called in 19 of the 1,235 hidden messages, 11 of them while drawing from nothing. No hidden message asks for a sketch. By the owner's decision of 18:10 that is wanted while the switch is on, so I count it apart. I did not read the code of the three tools this time.
3. I read 8 conversations each of `conv-h` and `conv-l`. `conv-h` holds its own contrast: 133 of its 597 messages draw nothing. I did not read `overlay/sketch.jsonl`.
4. The older hidden sets do not show a rise: 3 → 2 cases of 504 and 3 → 3 of 72. The negation set shows where nodes are lost: 8 cases of 72.

## Request

None.
