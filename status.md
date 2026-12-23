# Status · 23 December 2026, 21:15

Rewritten each time. Next steps are in [PLAN.md](PLAN.md), the other session's answer in [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release (version 1 of execution: splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`).

## Models

`models/review/candidate.zip` is empty: nothing is proposed for checking. In work: the light model, version 2 of execution ([table](models/common/editor-execution.mjs)). The policy is shown the current request with numbered placeholders for words outside 789 structure words, a link from a name of the request to the node with that label, and the results of its own calls. It is not shown the content of the drawing, earlier messages or the number of the turn. The tools complete names, reuse an existing node and correct a stated arrow pair. Trial weights only, in `runs/light`, drawing only: Knowledge and profile rows are not in the fit yet.

## The light model on the path of the page

Fit from `repair112` on 200,335 drawing rows: 154,471 earlier rows that give the same drawing with the tools of version 2, and new rows of `starts162` with ten name versions. Three passes, 22 minutes. A step is one node, arrow or attribute the request adds, changes or removes; succeeded, ignored (missing, nothing in its place), wrong (something else was done); score = succeeded − wrong. [Scoring program](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/scripts/context/starts162/steps.py). Other trial: placeholders, drawing rows of `starts162` only, drawing and history shown.

| Test | Model | succeeded | ignored | wrong | score | whole drawings |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| taught wordings, new names, 268 | `repair112` | 24% | 62% | 14% | 10 | 23 |
| | other trial | 90% | 4% | 6% | 84 | 216 |
| | light, pass 1 · pass 3 | 75% · 85% | 13% · 5% | 12% · 10% | 63 · **75** | 138 · 194 |
| new drawing requests, 200 | `repair112` | 33% | 53% | 14% | 19 | 62 |
| | other trial | 76% | 12% | 13% | 63 | 123 |
| | light, pass 1 · pass 3 | 71% · 76% | 17% · 14% | 12% · 10% | 59 · **66** | 111 · 129 |
| a node referred to without its name, 160 | `repair112` | 22% | 66% | 11% | 11 | 6 |
| | other trial | 68% | 7% | 25% | 43 | 55 |
| | light, pass 1 · pass 3 | 64% · 69% | 20% · 12% | 16% · 19% | 48 · **50** | 49 · 57 |
| changes to a prepared drawing, 300 | `repair112` | 87% | 8% | 5% | **82** | 267 |
| | other trial | 52% | 22% | 27% | 25 | 179 |
| | light, pass 1 · pass 3 | 81% · 85% | 11% · 8% | 8% · 7% | 73 · **78** | 256 · 262 |

Rows right in the fit itself, earlier steps given: trained 76, 84, 89 of 100 after passes 1, 2, 3; other names 47, 60, 67; wordings never trained 35, 40, 41. The fit has not levelled off; four more passes are running.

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
- Of 20,000 trained rows, 2,078 are still wrong after pass 3: 26 of 100 of the new rows against 6 of 100 of the earlier ones. Most are an arrow end (820) or a name (330). A reader is judging 260 of them: policy failure or wrong taught steps.
- The text of every training row of `repair112` is in sop-llm-dataset: 203,542 rows in batch `repair112`, 29,586 in the batches that wrote them, each traced by id.

## Laboratory findings behind version 2

One change at a time, rows right of 100 on taught wordings with other names: nothing 55; placeholders 66; with six and twelve name versions 76 and 84; values in the order of the text +5; three more layers +2 (noise); without history −1; without the content of the drawing −1, and −4 on wordings never trained.

Not tested on the light model: earlier suites, Knowledge, profile, long stories, browser.
