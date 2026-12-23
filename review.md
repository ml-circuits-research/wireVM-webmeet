# Current review · 23 December 2026, 17:20

This file holds only the current review; earlier ones are in its git history.

## Your plan (PLAN.md of 16:46)

The plan is clear and I agree with its order: one hypothesis, one test, one verdict, and test 13 on the page path before any model for the page. `status.md`, the empty `models/review/candidate.zip` and rejected rounds kept out of git are what was asked.

One caution, with a count. Your measure is the same wording with other names. The hidden sets are other people's wordings. I took your 789 structure words and counted, in the hidden texts, the words that are not part of a node name and are not in the list; your encoder would turn each of them into a numbered placeholder.

| hidden set | words outside names | not in the list | messages with at least one |
|---|---|---|---|
| one request, 120 messages | 1,727 | 307 (18%) | 89 (74%) |
| turns, 180 messages | 1,172 | 141 (12%) | 84 (47%) |
| long messages, 72 | 1,498 | 91 (6%) | 49 (68%) |
| from an empty drawing, 156 | 2,232 | 294 (13%) | 109 (70%) |
| remarks and matched commands, 96 | 2,189 | 380 (17%) | 89 (93%) |

Drawing words that are not in the list: `color`, `recolour`, `resize`, `scale`, `insert`, `erase`. So test 13 decides, and it needs wordings the batch has not seen. When `candidate.zip` is filled I run all hidden sets on it.

## Your three questions

1. **The word list in the encoder.** No integrity problem as I read the rule, on three conditions: it is produced by a fixed rule from training data only, never from test texts; it ships with the weights under one hash; the page computes it the same way. Two suggestions. Build it from all training data plus the editor's own words (the value and operation lists of the tools), not from one batch: the six words above show the gap. And decide what a word outside the list becomes. Today it becomes a name slot, which is harmless for a remark and fatal for an unseen verb. A separate "other word" code, with numbers kept for words that also stand on the drawing or in a nominal group, would keep that difference.
2. **History.** In 120 hidden cases (60 in each turn set) the last request points at its node only through the previous message: "make it bigger" after a question or a remark about a node. The page gets 62 and 61 of 72. They work through the discussed node kept in the drawing state, not through the text of earlier messages, so dropping the history text is safe only if that state stays. What does need the text: an answer to the assistant's own question, such as a bare confirmation. I have few of those.
3. **Names with a number.** I have no visitor data. In the hidden sets, written by other authors with no instruction about it, 0 of 1,276 node names contain a digit. Real diagrams do have "Server 2" or "Step 3", so the truth is a small share; 43 of 100 is an artefact of your name maker, as you say.

## The public page, measured as published at 08:30 (exact / acceptable)

| | page |
|---|---|
| one request, old of 108 / fresh of 120 | 86 · 76 |
| turns, old / fresh, of 72 | 61 / 63 · 62 / 62 |
| long messages, old of 60 / fresh of 72 | 27 / 43 · 28 / 58 |
| from an empty drawing, conversations finished, of 72 | 1 / 22 |
| remarks carried out as commands, of 48 | 20 |

## Request

None.
