# Status · 24 December 2026, 12:40

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page since 24 December, 12:34:** wireVSS `starts162`, build `aded7f6abce5fe43`, archive `d6169b05…` (nlu-demo `306f0b69`, tag `webmeet-2026-12-24`). Version 7 of execution, rows of every kind (drawing, Knowledge, profile, interrupted interviews, personal facts) with the written conversations `conv-k` and `conv-m`, seven passes: from the joint archive of `repair112`, seed 731, three passes at step 0.00015 and four at 0.00008, on 199,240 earlier rows of every kind and the rows built from batch `starts162`. The public site was opened in headless Chromium after the release: this build and archive, drawing and Knowledge answer, no page error, no failed request.

**Published before the sealed table for this archive.** The owner asked on 24 December, 12:25, for the release at once, for his own testing, perfect or not. The review had measured the drawing-only sibling (`a238e930…`) on its hidden sets; the table for `d6169b05…` is still owed, and the release notes say so.

**In the review slot:** `models/review/candidate.zip` = the archive on the page.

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

## Rows of every kind: the model on the page

Version 7, `conv-k` and `conv-m`, 253,806 rows, seven passes. Loader path, tools of 11:42.

| | `repair112` | on the page |
| --- | ---: | ---: |
| scores on the six drawing sets | 10, 19, 11, 30, 4, 82 | 84, 67, 54, 55, 52, 81 |
| whole drawings, of 1,349 | 436 | 878 |
| a node that should stay is deleted or renamed, of 1,049 cases | 42 | 11 |
| Knowledge, single questions, of 215 | 209 | **215** |
| Knowledge mixed with personal facts, of 124 turns | **108** | 76 |
| earlier transfer suite, requests passed of 144 | 97 | **122** |

- **The loss: personal facts about an animal.** 51 of the turns that differ are "My nightingale lives in Rome.": the animal is a placeholder like a name, the policy follows the pattern of a named person and stores the verb as the city. Seven passes do not change it. Facts about the visitor work ("I live in Boston", "Where do I live?").
- **Profile, for the demo** (owner, 24 December): the policy scores the dimension of the question. The profile tool then adds scores of its own: up to two dimensions that the words of the answer support, by the terms of December, and up to two that go with the scored one over the fictional profiles of the 22 training visitors, a table computed once. Through the staged page an answer moves up to five dimensions. These are the tool's scores, shown as minimally trained and not validated.
- **Through the files of the release:** the same drawing as the loader path in all 421 cases of two sets; 270 of 300 changes exact. In Chromium: drawing, Knowledge, a profile answer that moves five dimensions, a fact about the visitor; no page error; 0.1 to 1.5 seconds a message. The page asks the visitor before any deletion.
- **Of the steps the policy does, how many are right** (the owner's question; ignored steps not counted, unasked ones counted as wrong): 83 of 100 on four sets. Acting only where the lowest probability of a part's decisions is 0.9 or more: 92 of 100, keeping 53 of 100 right steps; 0.99: 95 of 100, keeping 35.

**On the GPU:** the final fit, for a second release: the same with `conv-n`, the repaired request `f590` and without 1,121 pieces that aim at a node they neither name nor point at; 71,872 rows from the batch.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 4,049 written requests and conversations.
