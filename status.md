# Status · 24 December 2026, 11:50

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page:** wireVSS `repair112`, unchanged since 23 December (version 1 of execution).

**In the review slot:** `models/review/candidate.zip` (`a238e930…`), there to be measured, not proposed: version 7 of execution with the written conversations `conv-k`, seven passes, drawing only.

## Drawing, by steps

Steps succeeded · ignored · wrong of 100, then the score, succeeded minus wrong; a step is a node, an arrow or an attribute a request asks for. Seven passes; the tools of 11:16, with the filters.

| Set | page, `repair112` | version 7 | version 7 with `conv-k`, in the slot |
| --- | --- | --- | --- |
| taught wordings, new names, 268 | score 10 | 90 · 4 · 6 → **84** | 88 · 5 · 7 → 81 |
| new drawing requests, 200 | 19 | 74 · 14 · 12 → 62 | 79 · 13 · 8 → **71** |
| a node referred to without its name, 160 | 11 | 71 · 11 · 18 → 53 | 72 · 12 · 17 → **55** |
| two messages, the second points back, 160 | 30 | 67 · 17 · 16 → **51** | 67 · 16 · 17 → 50 |
| written requests no fit trains on, 261 | 4 | 65 · 17 · 18 → 47 | 69 · 13 · 18 → **51** |
| changes to a prepared drawing, 300 | 82 | 89 · 5 · 5 → **84** | 87 · 7 · 6 → 81 |
| whole drawings, of 1,349 | 436 | 866 | **874** |

Hidden sets, version 7 by steps (review of 10:46): changes 624 · 126 · 36 against 593 · 161 · 32 for the page; from nothing 315 · 167 · 14 against 57 · 420 · 19; unasked changes 65 and 109 against 61 and 39.

## Mistakes that destroy

The owner's bar: a model may make mistakes, not destroy.

| A node that should stay is deleted or renamed | page | version 7, no filter | version 7 with `conv-k`, filters |
| --- | ---: | ---: | ---: |
| on my 1,049 drawing cases | 42 | 17 | 8 |
| on the reviewer's 504 hidden changes | 16 | | 13 for version 7 with the first filters |

On the reviewer's 72 hidden requests about deletion (11:06), version 7 does 33 of 58 asked deletions and deletes unasked in 4 cases; the page 30 and 5. Two of the four were "It stays." after the name, closed since `1cd01f8`.

## Filters in the tools

Each reads a fact from the request, the drawing and the calls; none guesses an intent or holds a list of intents. None changes any of 215,352 taught rows.

- **Delete**: the node stays where its sentence removes an arrow, the verb removes a connection, or the message says that the node, or "it" with no other node named, stays.
- **The whole label first**: a lookup hint that is a piece of a longer label of the drawing resolves to that node. On my 300 changes: 260 → 271 whole.
- **A rename needs a name**: refused when no word of the new name is written as a name. On the hidden sets it refused 7 names, right 7 times.
- **The reply names what was left**: a node that the message names in an order, a question or a note and that nothing acted on. "Could Bakery have that colour as well?" ended in "I see."; it now ends in "I did nothing for “Bakery”." No drawing changes; of 33 such notes on my sets, 28 are in cases where something asked was not done.
- Tried and left out because taught rows contradict them: a rename refused after an arrow sign; a deletion refused for a node neither named nor found; a deletion that needs a word of removal.
- The words of the books that versions 5 to 7 show the policy are pinned in a file since `315ddf6`; a word added to a tool no longer changes what a fitted model sees.

## Data written from the failures

Claude Opus 5.5, from a description of each kind, without sight of an evaluation case; executed in the editor.

| File of batch `starts162` | Kinds | Conversations | In a fit |
| --- | --- | ---: | --- |
| `conv-k` | talk that asks nothing, arrows typed to the left, names one on a line, several arrows by one phrase, ordinary nouns, two names by a word of place | 360 | version 7 in the slot |
| `conv-m` | names said in an order, a second message without names, typed notes with "it", deletions of exactly the nodes named | 240 | the fit of every kind that runs |
| `conv-n` | many ways of sending a node away, for the hidden requests about deletion | 120 | the final fit |

With `conv-k`, seven passes: new drawing requests 62 → 71, unseen wordings 47 → 51, unasked nodes 33 → 21 and 75 → 68, an arrow typed to the left 2 → 5 whole of 9. Also repaired at the source, after the review of 10:46: request `f590`, and the builder now leaves out a piece that changes a node it neither names, nor points at, nor describes from a named node.

## Rows of every kind

Version 7, `conv-k` and `conv-m`, three passes, 253,806 rows: drawing, Knowledge, profile, interrupted interviews, personal facts.

| | page | rows of every kind |
| --- | ---: | ---: |
| scores on the six drawing sets | 10, 19, 11, 30, 4, 82 | 79, 68, 52, 54, 52, 87 |
| Knowledge, single questions, of 215 | 209 | **215** |
| Knowledge mixed with personal facts, of 124 turns | **108** | 76 |
| earlier transfer suite, requests passed of 144 | 97 | **121** |

- Personal facts are the open loss: the right tools, the verb stored for the value ("My nightingale lives in Rome." keeps "lives"). Seven passes are running.
- **Profile, for the demo** (owner, 24 December): the policy scores the dimension of the question. The profile tool then adds scores of its own: up to two dimensions that the words of the answer support, by the terms of December, and up to two that go with the scored one in the fictional profiles of the 22 training visitors. Through the staged page an answer moves up to five dimensions. These are the tool's scores, shown as minimally trained and not validated.

**On the GPU:** rows of every kind, four more passes. Then the final fit: the same with `conv-n` and the repaired rows.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 4,049 written requests and conversations.
