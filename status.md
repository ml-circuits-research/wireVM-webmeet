# Status · 24 December 2026, 10:30

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page:** wireVSS `repair112`, unchanged since 23 December (version 1 of execution).

**In the review slot:** `models/review/candidate.zip` (`8c62721c…`), there to be measured, not proposed: version 7 of execution after seven passes, drawing only. The tools changed after it was put there (`d1764ca`, the delete tool); the staged site was checked again with them. Version 5 (`a8b39263…`) was measured there at 07:35.

## Drawing, by steps

Steps succeeded · ignored · wrong of 100, then the score, succeeded minus wrong; a step is a node, an arrow or an attribute a request asks for. Seven passes each, same rows, the tools of 05:00, before the filters. The staged site gives the same drawings as this path.

| Set | page, `repair112` | candidate of 23 December, list | version 7, by role |
| --- | --- | --- | --- |
| taught wordings, new names, 268 | score 10 | 89 · 4 · 7 → 82 | 90 · 4 · 6 → **84** |
| new drawing requests, 200 | 19 | 76 · 14 · 10 → **66** | 74 · 14 · 13 → 61 |
| a node referred to without its name, 160 | 11 | 70 · 13 · 17 → **53** | 71 · 11 · 18 → **53** |
| two messages, the second points back, 160 | 30 | 61 · 18 · 22 → 39 | 66 · 16 · 18 → **48** |
| written requests no fit trains on, 261 | 4 | 67 · 15 · 18 → **49** | 65 · 17 · 18 → 47 |
| changes to a prepared drawing, 300 | 82 | 86 · 8 · 6 → **80** | 82 · 8 · 9 → 73 |
| whole drawings, of 1,349 | 436 | 841 | **853** |

Version 7: a word is a placeholder where the reading puts it in a nominal and neither the tools nor the 789 words that come back in the written drawing requests know it; a word outside a nominal that the model has no learned vector for is one code. The owner keeps it. Two fits of the same rows differ by about five whole drawings a set.

## The nature of the mistakes

The owner's bar: mistakes are acceptable, destroying is not.

| A node that should stay is deleted or renamed | page | candidate, list | version 7 | version 7, filters |
| --- | ---: | ---: | ---: | ---: |
| on my 1,049 drawing cases | 42 | 16 | 17 | 10 |
| on the reviewer's 504 hidden changes (10:00) | 16 | 9 | | 13, with the delete rule only |

On my 300 changes to a prepared drawing no model deletes anything unasked; 20 of the 36 wrong steps of version 7 there landed on a neighbour whose label is a piece of the asked one. From nothing, mistakes are additions. Hidden sets, version 7 by steps (10:00): changes 625 · 124 · 37 against 593 · 161 · 32 for the page; from nothing 315 · 167 · 14 against 57 · 420 · 19; unasked changes 67 and 109 against 61 and 39.

## Filters in the tools

Each looks at a fact the tool can read from the request and the drawing; none guesses an intent. All three are in the tools since `ba24cba` and change none of 215,352 taught rows.

- **Delete**: the node stays where its sentence removes an arrow ("Remove the arrow between Ward and Morgue"), the verb removes a connection, or a clause says the node stays.
- **The whole label first**: a lookup hint that is a piece of a longer label of the drawing, where it stands in the request, resolves to that node.
- **A rename needs a name**: the new name is refused when no word of it is written as a name, a word for a change of size included ("turn Exit into the next smaller size").

Version 7 after seven passes with the three: changes to a prepared drawing 260 → 271 whole of 300, steps 82 · 8 · 9 → 89 · 5 · 5; whole drawings of 1,349 853 → 865; no whole drawing lost.

Tried and left out, because taught rows contradict them: a rename refused where an arrow sign stands between label and name (116 taught renames are written "A → B"); a deletion refused where the node is neither named nor found by a lookup (153 taught deletions point at a node through its neighbour, "the box after X"); a deletion that needs a word of removal (the taught deletions use more than fifty wordings).

A side effect to know: the eleven words the delete rule added to the book became visible to the policy, since versions 5 to 7 show the words of the books. Eight of them were not visible when the models were fitted. Five taught rows hold one. The hash of the visible words is computed but nothing checks it yet.

## Wordings: their count, and new kinds

Version 6, three passes, on a quarter, a half and all of the written requests of `starts162`: score on new drawing requests 56, 65, 65; on written requests no fit trains on 31, 40, 43. More wordings of the same kind flatten out.

New kinds: 360 conversations of six kinds the fits failed on (`conv-k` of batch `starts162`, Claude Opus 5.5, from a description of each kind); 345 execute as declared, 6,035 rows. Version 7 with and without them, three passes, same tools:

| Cases told by their wording | | without | with `conv-k` |
| --- | ---: | --- | --- |
| several arrows by one phrase ("an arrow to each", "fed by") | 81 | 25 whole, arrows 119 of 222 | **31** whole, arrows **133** |
| two names by a word of place or path | 18 | 5 whole | **7** |
| talk about a node that asks for nothing | 26 | 10 whole | **12** |
| names one on a line | 8 | 0 whole, 13 unasked nodes | 1 whole, **9** |
| an arrow typed to the left | 9 | 4 whole, arrows 10 of 19 | 4 whole, arrows 11 |

Scores on the six sets, without → with: 79 → 79, 64 → **68**, 51 → 50, **53** → 43, 45 → **50**, **88** → 82. The kinds aimed at move the right way and unasked nodes on unseen wordings fall from 77 to 69; two messages and changes to a prepared drawing fall. One fit each; the seven passes are running.

## One fit with rows of every kind

Version 6, three passes, 245,254 rows. A measure, not a proposal.

| | page | rows of every kind |
| --- | ---: | ---: |
| whole drawings on the six sets, of 1,349 | 436 | 847 |
| Knowledge, single questions, of 215 | 209 | **215** |
| Knowledge mixed with personal facts, of 124 turns | **108** | 79 |
| earlier transfer suite, requests passed of 144 | 97 | **129** |

- Drawing loses nothing by the other kinds. The converted rows bring the mixed conversations from 31 to 79; 51 of the 55 turns that still differ store the verb for the value ("My nightingale lives in Rome." keeps "lives").
- Profile does not hold under placeholders where one answer covers several dimensions: 145 of 147 such trained rows stay wrong. The owner's decision: the profile tool chooses dimension and score itself; those scores will be the tool's, not the policy's.

## How much comes from the reader

A name written for the first time is not read as one nominal in 15 of 100 cases of my sets; those cases carry half of the unasked and of the missing nodes, a sixth on the hidden set that draws from nothing. Inputs, readings and counts: `known-failures.md` of soplang-nlu.

## On the GPU

Version 7 with `conv-k` from three to seven passes, running.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 3,569 written requests and conversations, `conv-k` among them. Not measured on any new model: lookup41, long stories, the profile interview itself.
