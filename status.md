# Status · 23 December 2026, 22:00

Rewritten each time. Next steps are in [PLAN.md](PLAN.md), the other session's answer in [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release (version 1 of execution: splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`).

## Models

`models/review/candidate.zip` is empty: nothing is proposed for checking. In work: the light model, version 2 of execution ([table](models/common/editor-execution.mjs)). The policy is shown the current request with numbered placeholders for words outside 789 structure words, a link from a name of the request to the node with that label, and the results of its own calls. It is not shown the content of the drawing, earlier messages or the number of the turn. The tools complete names, reuse an existing node and correct a stated arrow pair. Trial weights only, in `runs/light`, drawing only: Knowledge and profile rows are not in the fit yet.

## The light model on the path of the page

Fit from `repair112` on 200,335 drawing rows: 154,471 earlier rows that give the same drawing with the tools of version 2, and new rows of `starts162` with ten name versions. Three passes, 22 minutes, then four more with a smaller step, 31 minutes. A step is one node, arrow or attribute the request adds, changes or removes; succeeded, ignored (missing, nothing in its place), wrong (something else was done); score = succeeded − wrong. [Scoring program](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/scripts/context/starts162/steps.py). Other trial: placeholders, drawing rows of `starts162` only, drawing and history shown.

| Test | Model | succeeded | ignored | wrong | score | whole drawings |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| taught wordings, new names, 268 | `repair112` | 24% | 62% | 14% | 10 | 23 |
| | other trial | 90% | 4% | 6% | 84 | 216 |
| | light, three · seven passes | 85% · 89% | 5% · 4% | 10% · 7% | 75 · **82** | 194 · 211 |
| new drawing requests, 200 | `repair112` | 33% | 53% | 14% | 19 | 62 |
| | other trial | 76% | 12% | 13% | 63 | 123 |
| | light, three · seven passes | 76% · 75% | 14% · 13% | 10% · 11% | 66 · **64** | 129 · 123 |
| a node referred to without its name, 160 | `repair112` | 22% | 66% | 11% | 11 | 6 |
| | other trial | 68% | 7% | 25% | 43 | 55 |
| | light, three · seven passes | 69% · 69% | 12% · 13% | 19% · 19% | 50 · **50** | 57 · 59 |
| changes to a prepared drawing, 300 | `repair112` | 87% | 8% | 5% | **82** | 267 |
| | other trial | 52% | 22% | 27% | 25 | 179 |
| | light, three · seven passes | 85% · 86% | 8% · 8% | 7% · 7% | 78 · **79** | 262 · 262 |

Rows right in the fit itself, earlier steps given, after passes 1, 3 and 7: trained 76, 89, 96 of 100; other names 47, 67, 79; wordings never trained 35, 41, 44. More passes help taught wordings and nothing else.

## Earlier drawing suites on the light model

Seven passes, through [regression162](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/regression162) with the suites' own cases, splitter and grading; the archive keeps the tool rules of its version. Recorded `repair112` first, then the light model.

| decomposition90, joint93 | exact of 100 | requested effects reached | messages with unasked changes |
| --- | ---: | ---: | ---: |
| controls | 74 · 74 | 57 · 55 of 70 | 12 · **17** |
| independent | 45 · 57 | 206 · 227 of 292 | 11 · **15** |
| dependent | 45 · 51 | 198 · 215 of 282 | 14 · **32** |

parameters79 with tool rules, of 100: size 50 · 48, arrow 38 · 48, properties 50 · 46.

The light model does more of what is asked and adds more that is not, most of all where one part of a message depends on another. Its own bar for the review slot, unasked changes no more than `repair112`, is not met.

## What dividing the message does

The same light model, pass 3, the same requests. Whole: no division. Learned: the splitter of version 2 and the one of the page. Symbolic: the two divisions of the syntax graph, which give the same numbers here.

| Score (whole drawings) | whole | learned, version 2 | learned, page | symbolic |
| --- | ---: | ---: | ---: | ---: |
| new drawing requests, 200 | 63 (127) | 66 (129) | 66 (129) | 62 (120) |
| taught wordings, new names, 268 | 77 (193) | 75 (194) | 76 (190) | 72 (176) |
| a node referred to without its name, 160 | 47 (54) | 50 (57) | 49 (55) | 43 (44) |

For this model the division matters little: the learned splitters and no division are within three points; the symbolic division is three to seven points lower.

## Found in the data

- 183,762 earlier rows run again with the tools of version 2: 154,471 kept, 3,621 give another drawing and are left out, 803 stop, 24,521 ask for profile or Knowledge and wait for their step.
- Of 20,000 trained rows, 2,078 were still wrong after pass 3 and 719 after pass 7. Opus 5.5 read 260 of the first: taught steps right 183, cannot be settled from what was shown 61 (position descriptions, arrow labels), right but incomplete 11, wrong 5. Of the 5, three lacked what the reader needed, one was a part shown with its whole message, one was a wording with two readings, now rewritten in the batch. No confirmed labelling error; the failures are the policy's. [Verdicts](tests/lineage/simulation/starts162/read-wrong-rows.jsonl).
- The text of every training row of `repair112` is in sop-llm-dataset: 203,542 rows in batch `repair112`, 29,586 in the batches that wrote them, each traced by id.

## Laboratory findings behind version 2

One change at a time, rows right of 100 on taught wordings with other names: nothing 55; placeholders 66; with six and twelve name versions 76 and 84; values in the order of the text +5; three more layers +2 (noise); without history −1; without the content of the drawing −1, and −4 on wordings never trained.

Not tested on the light model: Knowledge, profile, lookup41, long stories, browser.
