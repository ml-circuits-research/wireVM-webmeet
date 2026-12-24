# Status · 24 December 2026, 10:00

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page:** wireVSS `repair112`, unchanged since 23 December (version 1 of execution).

**In the review slot:** `models/review/candidate.zip` (`8c62721c…`), there to be measured, not proposed: version 7 of execution after seven passes, drawing only. The tools changed after it was put there (`d1764ca`, the delete tool); the staged site was checked again with them. Version 5 (`a8b39263…`) was measured there at 07:35.

## Drawing, by steps

Steps succeeded · ignored · wrong of 100, then the score, succeeded minus wrong; a step is a node, an arrow or an attribute a request asks for. Seven passes each, same rows, the tools of 05:00. The staged site gives the same drawings as this path.

| Set | page, `repair112` | candidate of 23 December, list | version 7, by role |
| --- | --- | --- | --- |
| taught wordings, new names, 268 | score 10 | 89 · 4 · 7 → 82 | 90 · 4 · 6 → **84** |
| new drawing requests, 200 | 19 | 76 · 14 · 10 → **66** | 74 · 14 · 13 → 61 |
| a node referred to without its name, 160 | 11 | 70 · 13 · 17 → **53** | 71 · 11 · 18 → **53** |
| two messages, the second points back, 160 | 30 | 61 · 18 · 22 → 39 | 66 · 16 · 18 → **48** |
| written requests no fit trains on, 261 | 4 | 67 · 15 · 18 → **49** | 65 · 17 · 18 → 47 |
| changes to a prepared drawing, 300 | 82 | 86 · 8 · 6 → **80** | 82 · 8 · 9 → 73 |
| whole drawings, of 1,349 | 436 | 841 | **853** |

Version 7: a word is a placeholder where the reading puts it in a nominal and neither the tools nor the 789 words that come back in the written drawing requests know it; a word outside a nominal that the model has no learned vector for is one code; words of grammar stay by their slot in the reading. The owner keeps it. It is level with the list. Two fits of the same rows differ by about five whole drawings a set.

## The nature of the mistakes

The owner's bar: mistakes are acceptable, destroying is not.

| On 1,049 drawing cases | page | candidate, list | version 7 | version 7, delete rule |
| --- | ---: | ---: | ---: | ---: |
| a node that should stay is deleted or renamed | 42 | 16 | 17 | 12 |

On the 300 changes to a prepared drawing no model deletes anything unasked. The 36 wrong steps of version 7 there: the change lands on a neighbour whose label is a piece of the asked one (ask "Lab Work", change "Lab") 20, an arrow added 10, another value 5, a node added 1. From nothing, mistakes are additions.

## Filters in the tools

Each looks at a fact the tool can read from the request and the drawing; none guesses an intent.

- **Delete**, in the tools since `d1764ca`: the node stays where its sentence removes an arrow ("Remove the arrow between Ward and Morgue"), the verb removes a connection, or a clause says the node stays. None of the 11,567 taught deletions is refused. Four deletions of nodes for an arrow and one for "stays as is" are gone; no other drawing changes.
- **The whole label first**, being checked on every taught row: a hint that is a piece of a longer label of the drawing, where it stands in the request, resolves to that node. On the 300 changes, version 7: whole 260 → 271, wrong steps 36 → 21, none worse.

## Does the count of wordings matter

Version 6, three passes, on a quarter, a half and all of the written requests of `starts162`.

| Score | a quarter | a half | all |
| --- | ---: | ---: | ---: |
| new drawing requests | 56 | 65 | 65 |
| written requests no fit trains on | 31 | 40 | 43 |
| rows of unseen wordings inside the fit, of 100 | 31 | 36 | 43 |

More wordings of the same kind flatten out on the independent sets. New kinds are what is missing: 360 conversations of six kinds the fits failed on are written (`conv-k` of batch `starts162`, Claude Opus 5.5, from a description of each kind) and being executed in the editor.

## One fit with rows of every kind

Version 6, three passes, 245,254 rows. A measure, not a proposal.

| | page | rows of every kind |
| --- | ---: | ---: |
| whole drawings on the six sets, of 1,349 | 436 | 847 |
| Knowledge, single questions, of 215 | 209 | **215** |
| Knowledge mixed with personal facts, of 124 turns | **108** | 79 |
| earlier transfer suite, requests passed of 144 | 97 | **129** |

- Drawing loses nothing by the other kinds. The converted rows bring the mixed conversations from 31 to 79; 51 of the 55 turns that still differ store the verb for the value ("My nightingale lives in Rome." keeps "lives").
- Profile does not hold under placeholders where one answer covers several dimensions: 145 of 147 such trained rows stay wrong, the nouns that tell the dimension being placeholders. The owner's decision: the profile tool chooses dimension and score itself. Profile scores will then be the tool's, not the policy's.

## How much comes from the reader

A name written for the first time is not read as one nominal in 15 of 100 cases of my sets. Those cases carry half of the unasked and of the missing nodes ([reading-share.mjs](tools/simulation/starts162/reading-share.mjs)); on the hidden set that draws from nothing, a sixth. With every name read well a quarter of the asked arrows is still missing, and 85 of 100 taught wordings are drawn whole against 44 of 100 unseen ones. Inputs, readings and counts: `known-failures.md` of soplang-nlu.

## On the GPU, in this order

1. The fit with rows of every kind to seven passes, running.
2. Version 7 with `conv-k`, three passes, read against version 7 by the kinds of failure it was written for.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 3,569 written requests and conversations. Not measured on any new model: lookup41, long stories, the profile interview itself.
