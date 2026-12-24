# Status · 24 December 2026, 09:00

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page:** wireVSS `repair112`, unchanged since 23 December (version 1 of execution).

**In the review slot:** `models/review/candidate.zip` (`8c62721c…`), there to be measured, not proposed: version 7 of execution after seven passes, drawing only, same rows and settings as the others. Version 5 (`a8b39263…`) was measured there at 07:35. The candidate of 23 December (`cd2d2f14…`, version 2, placeholders by a list) is in the history of the slot.

## Drawing, by steps

Steps succeeded · ignored · wrong of 100, then the score, succeeded minus wrong; a step is a node, an arrow or an attribute a request asks for. Seven passes each, same rows and tools. The staged site gives the same drawings as this path.

| Set | candidate of 23 December, list | version 5, by role | version 7, by role, list and code for the unknown |
| --- | --- | --- | --- |
| taught wordings, new names, 268 | 89 · 4 · 7 → 82 | 90 · 5 · 5 → **85** | 90 · 4 · 6 → 84 |
| new drawing requests, 200 | 76 · 14 · 10 → 66 | 78 · 12 · 10 → **68** | 74 · 14 · 13 → 61 |
| a node referred to without its name, 160 | 70 · 13 · 17 → **53** | 66 · 13 · 21 → 45 | 71 · 11 · 18 → **53** |
| two messages, the second points back, 160 | 61 · 18 · 22 → 39 | 63 · 17 · 20 → 43 | 66 · 16 · 18 → **48** |
| written requests no fit trains on, 261 | 67 · 15 · 18 → **49** | 63 · 14 · 23 → 40 | 65 · 17 · 18 → 47 |
| changes to a prepared drawing, 300 | 86 · 8 · 6 → **80** | 85 · 9 · 6 → 79 | 82 · 8 · 9 → 73 |
| whole drawings, of 1,349 | 841 | 839 | **853** |
| unasked nodes on the wordings no fit trains on | **65** | 101 | 75 |

Version 6 after seven passes: scores 82, 63, 53, 47, 44, 76; 854 whole drawings; 82 unasked nodes. Two fits of the same rows differ by about five whole drawings a set. `repair112` scores 10, 19, 11, 30, 4 and 82.

**The versions by role.** Version 5: a word is the content of a name where the reading puts it in a nominal, unless the tools already know the word. Version 6: the 789 words that come back in the written drawing requests stay visible in a nominal too; that list is drawn from text and waits for the owner. Version 7: one code for a word outside a nominal that the model has no learned vector for, a verb such as "lends"; words of grammar stay by their slot in the reading. At three passes, whole drawings of 1,349: list 815, version 5 812, version 6 827, version 7 **837**. After seven passes version 7 is level with the list: the sum of the six scores is 366 against 369, it gains on two messages and loses on changes to a prepared drawing.

## One fit with rows of every kind

Version 6, three passes, 245,254 rows: drawing, Knowledge, profile, interrupted interviews, personal facts. A measure, not a proposal.

| | `repair112`, the page | drawing rows only | rows of every kind |
| --- | ---: | ---: | ---: |
| whole drawings on the six sets, of 1,349 | | 827 | **847** |
| Knowledge, single questions, of 215 | 209 | | **215** |
| Knowledge mixed with personal facts, of 124 turns | **108** | | 79 |
| earlier transfer suite, requests passed of 144 | 97 | | **129** |

- Drawing loses nothing by the other kinds.
- The converted rows bring the mixed conversations from 31 to 79. Of the 55 turns that still differ from the page, 51 are personal facts with the right tools and the wrong value: "My nightingale lives in Rome." stores "lives". Training holds 328 such rows.
- **Profile does not hold under placeholders.** Trained rows still wrong at the step that infers a score: 1 to 6 of 100 where the question fixes the dimension, 22 to 33 in mixed conversations, 145 of 147 where one answer covers several dimensions ("I switch between three languages with my neighbours"): the nouns that tell the dimension are placeholders. The fit by list had the same.
- One list of visible words cannot serve both: of the 2,072 words of the training names, 749 come back in 20 or more requests of the other tools. A word is a name in a drawing request and content in an answer.

## How much comes from the reader

The candidate of 23 December on 1,049 drawing cases, split by how the reader gave the names a request writes for the first time ([reading-share.mjs](tools/simulation/starts162/reading-share.mjs)).

| Cases | | whole drawings | asked nodes right | unasked nodes | asked arrows right | unasked arrows |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| every new name read as one nominal | 619 | 62 of 100 | 95 of 100 | 53 | 76 of 100 | 227 |
| one name or more not read as one nominal | 160 | 30 of 100 | 80 of 100 | 73 | 54 of 100 | 102 |
| no new name, only nodes of the drawing | 270 | 53 of 100 | 98 of 100 | 14 | 89 of 100 | 78 |

- A misread name is in 15 of 100 cases and carries half of the unasked nodes and half of the missing nodes. Read well, about two fifths of the node mistakes and one sixth of the arrow mistakes would go. Inputs, readings and counts: `known-failures.md` of soplang-nlu.
- On the reviewer's hidden set that draws from nothing the reader weighs less: 91 of 100 names are read as one nominal, and the 16 conversations of 72 with a misread name carry 6 of the candidate's 38 unasked nodes and 16 of its 57 missing nodes.
- The larger part is not the reader. With every name read well a quarter of the asked arrows is still missing. And the wording weighs more than the name: with every name read well, 85 of 100 taught wordings are drawn whole, 69 of 100 new drawing requests, 44 of 100 unseen wordings.

## On the GPU, in this order

1. A learning curve: version 6 on a half and on a quarter of the written requests of `starts162`, to see whether more written requests would help.
2. The fit with rows of every kind to seven passes: do the personal facts come with more passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones in `converted/`. Not converted: `exchanges-v1` (9,150) and the drawing packs by name and rename (2,755). Not measured on any new model: lookup41, long stories, the profile interview itself.
