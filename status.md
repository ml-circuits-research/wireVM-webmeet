# Status · 23 December 2026, 23:45

Rewritten each time. Next steps are in [PLAN.md](PLAN.md), the other session's answer in [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release (version 1 of execution: splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`).

## Models

**`models/review/candidate.zip`: an intermediate model, put there at the owner's request for a quick review. Drawing only. Not for the page.** SHA-256 `cd2d2f14e584ba36…`, `candidate.json` beside it.

| | |
| --- | --- |
| What | The light model: wireVSS fitted from `repair112`, seven passes (three at step 0.00015, four at 0.00008), seed 731, on 200,335 drawing rows. |
| Run as | Version 2 of execution, read from the archive ([table](models/common/editor-execution.mjs)). Tool rules `name: whole`, `arrow`, `pairs`, `property`, `size`, `lookup`; `reuseNodes`, `statesMisses`. Splitter `tests/lineage/simulation/starts162/cutter-r3.json` (`44b13ed0…`). Structure words `structure-words.json` (`6c7a7959…`, 789 words). |
| The policy is shown | The current request with numbered placeholders for words outside the list, values in the order of the text, a link from a name of the request to the node with that label, the results of its own calls. Not shown: the content of the drawing, earlier messages, the number of the turn. |
| Trained on | Batch `repair112`: the 154,471 rows that give the recorded drawing with the tools of version 2 ([recheck.mjs](tools/simulation/starts162/recheck.mjs) rebuilds the selection). Batch `starts162`: every authored file, twelve name versions, ten of them trained. No Knowledge or profile row. |
| To measure | `bash tools/simulation/starts162/evaluate.sh $PWD/models/review/candidate.zip CASES.jsonl OUT` for requests with a known final drawing (`board`, `text` or `turns`, `nodes`, `edges`); the same with `edits` in place of the file for the 300 changes; then `steps.py CASES.jsonl name=OUT.json` in nlu-demo for the score by steps. Earlier drawing suites: `regression162/run.sh`. |
| Cannot | Run in the built page or through `build-review`. Answer Knowledge or profile: those rows are not in the fit, so those suites must not be read as a result. |
| Known weakness | More unasked changes than `repair112` on decomposition90, see below. Cause found, test running: [PLAN.md](PLAN.md), step 1. |

## The candidate on the path of the page

A step is one node, arrow or attribute the request adds, changes or removes: succeeded, ignored (missing, nothing in its place), wrong (something else was done). Score = succeeded − wrong. [Scoring program](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/scripts/context/starts162/steps.py), [results per request](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/starts162).

| Test | Model | succeeded | ignored | wrong | score | whole drawings |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| taught wordings, new names, 268 | `repair112` | 24% | 62% | 14% | 10 | 23 |
| | candidate | 89% | 4% | 7% | **82** | 211 |
| new drawing requests, 200 | `repair112` | 33% | 53% | 14% | 19 | 62 |
| | candidate | 75% | 13% | 11% | **64** | 123 |
| a node referred to without its name, 160 | `repair112` | 22% | 66% | 11% | 11 | 6 |
| | candidate | 69% | 13% | 19% | **50** | 59 |
| changes to a prepared drawing, 300 | `repair112` | 87% | 8% | 5% | **82** | 267 |
| | candidate | 86% | 8% | 7% | 79 | 262 |

These four sets were written in this session, three of them by agents in the style of the training texts. In the fit itself, earlier steps given, after passes 1, 3 and 7: trained rows right 76, 89, 96 of 100; other names 47, 67, 79; wordings never trained 35, 41, 44. More passes help taught wordings and nothing else.

## Earlier drawing suites on the candidate

Through [regression162](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/regression162), with the suites' own cases, splitter and grading; the archive keeps the tool rules of its version. Recorded `repair112` first, then the candidate.

| decomposition90, joint93 | exact of 100 | requested effects reached | messages with unasked changes |
| --- | ---: | ---: | ---: |
| controls | 74 · 74 | 57 · 55 of 70 | 12 · **17** |
| independent | 45 · 57 | 206 · 227 of 292 | 11 · **15** |
| dependent | 45 · 51 | 198 · 215 of 282 | 14 · **32** |

parameters79 with tool rules, of 100: size 50 · 48, arrow 38 · 48, properties 50 · 46. The candidate does more of what is asked and adds more that is not, most of all where one part of a message depends on another. The bar set for a model to publish, unasked changes no more than `repair112`, is not met.

## After the review of 22:30

The hidden sets confirm drawing from nothing (nodes 44 to 191 of 252, arrows 12 to 111 of 224) and show what my sets hid: twice the unasked nodes and arrows, no exact graph of five nodes or more, and a loss where a message points back at the one before (several turns 61 to 51 of 72). My statement that history neither helps nor hurts held for single requests only. Cause seen in the code: version 2 hides every wire of the drawing, and with them the wire that says which node was last talked about.

Two development sets added for this, failures read ([cases](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/cases/context/starts162)):

| Set | Model | succeeded | ignored | wrong | score | whole |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| two messages, the second points back, 160 | `repair112` | 46% | 39% | 16% | 30 | 55 |
| | candidate | 57% | 20% | 23% | 34 | 67 |
| written requests no fit trains on, 261 | `repair112` | 18% | 68% | 14% | 4 | 24 |
| | candidate | 67% | 14% | 19% | 48 | 103 |

Turns by group, whole of 20, `repair112` · candidate: it after a mention 15 · 13, it after a change 10 · 16, remark then command 15 · 18, named control 11 · 15, both 0 · 1, the other one 0 · 1, the same again 0 · 0, an ordinal 4 · 3. Neither model resolves both, the other one, the same again or an ordinal.

Held-out requests by group, whole: one message 67 of 146, one message with five nodes or more 26 of 73, several messages 9 of 39. (A first version of this set filled a renamed node with one name twice; corrected, numbers above are the corrected ones; the counts of causes below are from the first version.) The candidate's 75 unasked nodes there: 38 a piece of an asked name or the name with extra words, 23 with an ordinary word outside the list, 14 made of list words. Arrows: 223 missing (102 lack an end node, 98 have both ends, 23 reversed), 170 extra (73 between asked nodes, 69 on an unasked node, 28 reversed). The extent of a name is the first cause of unasked nodes, ahead of the word list.

## What dividing the message does, and the data

Same candidate, same requests, five ways of dividing a message: given whole or divided by either learned splitter the scores are within three points; the symbolic division of the syntax graph is three to seven lower. Not what holds the model back.

Opus 5.5 read 260 trained rows the policy still got wrong after pass 3: taught steps right 183, cannot be settled from what was shown 61, right but incomplete 11, wrong 5, none of the 5 a confirmed labelling error ([verdicts](tests/lineage/simulation/starts162/read-wrong-rows.jsonl)). The text of every training row of `repair112` is in sop-llm-dataset: 203,542 rows in batch `repair112`, 29,586 in the batches that wrote them.

## Unasked changes: what was tested

- **A longer word list, refuted.** Version 3 used 9,230 structure words from all the training text and treated every word of a label on the drawing as a name. Same rows, same two fits. Messages with unasked changes on decomposition90: 19, 18, 34 against 17, 15, 32 for the candidate. Taught wordings with new names 199 whole against 211; held-out wordings score 38 against 46; parameters79 better (size 54, arrow 49, properties 61 against 48, 48, 46). Not adopted; its code and list are deleted.
- **Where the unasked nodes of the candidate come from**, held-out wordings, 82 nodes: the policy pointed at that very text in 53 (22 of them a piece of an asked name or the name with more words, 31 ordinary words taken for a name, such as "oldest piece" in a remark); the tool changed a hint in 12 ("package registry" cut to "registry", "concourse" grown to "concourse point"); 10 have no matching hint; 7 asked nodes are missing although the policy pointed at the exact name.
- **The rows left out of the fit** (review, point 5): of 4,424, 3,700 give the same drawing with the tools of the page and of version 2, so only their record is older than the tools; they are now kept with the drawing of today. 724 are changed by a rule of version 2: 638 by the three name rules, 73 by the arrow pair rule, 13 by others. Those stay out and are the cases to read for the name rules.

## Done since the review of 23:04

- **The built page.** `node nlu-demo/scripts/candidate/stage.mjs OUT` stages the model of the review slot as the wireVSS policy of a copy of the published site, every policy file from the committed HEAD of wireVM-webmeet; the loader of the site applies the version of execution the model names. `tools/simulation/starts162/page-evaluate.sh OUT/ CASES.jsonl PREFIX` runs cases through that copy with the site's own session, reader, loader and tools, files read from the folder, no server. The site asks before it deletes; the visitor of the cases confirms. Candidate, 160 cases of two messages: the staged site and the loader path give the same drawing in every case, 69 whole each. The other sets are being compared now.
- **The register of the conversation**, in the virtual machine ([register.mjs](wireVMTools/common/register.mjs), words in `worlds/diagram/editor/register.json` of sop-llm-dataset): after each message the nodes it named or worked on are recorded in order; a lookup of both, them, all three, the other one, the rest, the first, the second, the last is answered from it. No tool has rules of its own for these and no word is in the code. On in version 2 only. With it the candidate, unchanged, goes from 67 to 69 whole on the cases of two messages.
- **Remark rows.** A remark about one node of the drawing is taught as a lookup of that node and an acknowledgement, so the node becomes the one talked about. A fit of version 2 on the corrected rows is running (also the 2,908 earlier rows kept with the drawing of today): after its first pass, rows right in the fit 80, other names 48, wordings never trained 38 of 100, as the candidate's fit at that point.
- **Rows taught through the register.** The builder now teaches one lookup of the pointing expression when the virtual machine resolves it to the nodes the message works on: in the 300 conversations with references, 122 lookups a name version (the first 17, both 14, the second 12, the last 12, the other 12, them 7). Data for the next fit is being built.
- Version 4 (the focus wire shown to the policy) was stopped before its fit and deleted. A fit had written a wrong version number into trial weights of version 3 (a variable used twice); found by the loader refusing them, fixed, the candidate was not affected.

## Laboratory findings behind version 2

Rows right of 100 on taught wordings with other names, single requests, one change at a time: nothing 55; placeholders 66; six and twelve name versions 76 and 84; values in the order of the text +5; three more layers +2 (noise); without history −1; without the content of the drawing −1, and −4 on wordings never trained.

Not measured on the candidate: Knowledge, profile, lookup41, long stories, the built page.
