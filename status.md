# Status · 24 December 2026, 11:05

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page:** wireVSS `repair112`, unchanged since 23 December (version 1 of execution).

**In the review slot:** `models/review/candidate.zip` (`a238e930…`), there to be measured, not proposed: version 7 of execution with the written conversations `conv-k`, seven passes, drawing only. Fitted from the joint archive of `repair112`, seed 731, three passes at step 0.00015 and four at 0.00008, on 154,699 earlier drawing rows and the rows built from batch `starts162` with `conv-k` (not `conv-m`). Version 7 without them (`8c62721c…`) was measured there at 10:00 and 10:46.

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

Tried and left out, because taught rows contradict them: a rename refused after an arrow sign (116 taught renames are written "A → B"); a deletion refused where the node is neither named nor found by a lookup (153 taught deletions point at a node through its neighbour); a deletion that needs a word of removal (the taught deletions use more than fifty wordings).

A side effect: the eleven words the delete rule added to the book became visible to the policy, eight of them for the first time; five taught rows hold one. Nothing checks the visible words of a fitted model yet; see the plan.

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

After seven passes, same tools, scores on the six sets without → with: 84 → 81, 62 → **71**, 53 → 55, 51 → 50, 47 → **51**, 84 → 81; whole drawings of 1,349 866 → **874**; unasked nodes on new drawing requests 33 → 21, on unseen wordings 75 → 68; a node that should stay gone 10 → 8. An arrow typed to the left: 2 → 5 whole of 9. The fall on two messages seen after three passes was noise. A second file, `conv-m`, 240 conversations of four kinds that this fit showed missing, is written and in the fit that runs.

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

## On the GPU

One fit with rows of every kind under version 7, with `conv-k` and `conv-m`: three passes, then four more.

**Reader.** A name written for the first time is not read as one nominal in 15 of 100 cases of my sets, 9 of 100 on the hidden set; inputs and counts are in `known-failures.md` of soplang-nlu.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 3,569 written requests and conversations, `conv-k` among them. Not measured on any new model: lookup41, long stories, the profile interview itself.
