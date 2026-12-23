# Status · 23 December 2026, 20:00

Rewritten each time. Next steps and the questions for review are in [PLAN.md](PLAN.md).

## On the page

wireVSS `repair112`, unchanged since the morning release. Splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`. In the code and off: whole names, arrow pairs, reuse of an existing node, numbered placeholders in the encoder.

## Models

`models/review/candidate.zip` is empty: nothing is proposed for checking. Rounds 1 to 4 of `starts162` are rejected and not in git. Round 3 drew more (108 of 200 new drawing requests against 62) and changed what nobody asked for in 35 to 40 of 100 messages of the [earlier suites](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/regression162), against 11 to 14 for `repair112`.

## What was done today

- Moved training data, cases and results to their homes and wrote the rule in `AGENTS.md`.
- Restored the earlier suites for any archive; `repair112` reproduces its recorded numbers.
- Replaced rounds of data and fits by single tests of one idea each, all from `repair112`, on drawing rows of `starts162`. [Code](tools/simulation/starts162/memorise.py), [kinds of mistakes](tools/simulation/starts162/errors.py).
- Numbered placeholders before the encoder ([code](models/common/placeholders.mjs), [test](tests/common/placeholders.test.mjs)), off by default. The structural encoder only accepts a text to encode beside a literal.
- Housekeeping asked in the review: 247 weight files (834 MiB) and 17 raw result archives (153 MiB) moved out of git and listed in `models/archived-weights.jsonl` and `tests/lineage/archived-results.jsonl`. Five candidate models stay. Tracked size is 520 MiB. Tests 214 of 214, audit, catalog and page build pass. The review build of `repair112` stops at the pinned reader bundle, which was already newer on this machine.
- The word lists added to the tools this morning are now in their source in sop-llm-dataset and in the audit ledgers; the audit had been failing since then.
- The builder now teaches texts that ask for nothing as a plain acknowledgement.

## Does a taught wording work with other names?

Not a page measurement. Train on some name versions of each of about 2,450 written requests until 97 of 100 trained rows are right; test 3,000 rows of the same requests with other names. A row is right when every step is right given the correct steps before it. One run each; two runs differ by about 2 in 100.

| Change, one at a time | Right of 100 |
| --- | ---: |
| nothing: names of the batch, 3 name versions | **55** |
| 1 name version · 6 name versions | 34 · 65 |
| **numbered placeholders**, 3 · 6 · 12 versions | **66 · 76 · 84** |
| three more layers | 57 |
| no history, the board and the request only | 55 |
| placeholders, 6 versions, through the real encoder: with history · without history · without history and with the drawing hidden | 77 · 76 · 75 |
| best case, names known in advance: one capitalised word · the same 16 names | 80 · 86 |

Hidden drawing: the wires of the drawing keep their places and lose their content; a link says which name of the request is which node. On wordings never trained the three runs give 48, 46 and 42 of 100. So for a taught wording the policy needs neither the history nor the content of the drawing; on a new wording the content is worth about 4 in 100.

With placeholders and 6 versions, by the names in the request: one capitalised word 92, capitalised with several words 89, no capital 81, with a number 67.

## On the path of the page, by steps

The owner asked for a measure that does not hide progress. A step is one node, arrow or attribute (colour, shape, size, name) the request adds, changes or removes. Succeeded: it is on the drawing. Ignored: it is missing and nothing stands in its place. Wrong: something else was done, a wrong name, a reversed arrow, an unasked node or arrow, or a lost part. Score = succeeded − wrong: 0 for doing nothing, 100 for perfect. [Scoring program](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/scripts/context/starts162/steps.py). The two trials start from `repair112`, see six name versions of each written request, drawing rows only, and are not candidates; they differ only in the placeholders.

| Test | Model | succeeded | ignored | wrong | score | whole drawings |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| taught wordings, new names, 268 | `repair112` | 24% | 62% | 14% | 10 | 23 |
| | round 3 | 75% | 14% | 11% | 64 | 155 |
| | trial without placeholders | 82% | 8% | 10% | 72 | 182 |
| | trial with placeholders | 90% | 4% | 6% | **84** | 216 |
| new drawing requests, 200 | `repair112` | 33% | 53% | 14% | 19 | 62 |
| | round 3 | 68% | 15% | 18% | 50 | 108 |
| | trial without placeholders | 70% | 15% | 15% | 55 | 109 |
| | trial with placeholders | 76% | 12% | 13% | **63** | 123 |
| a node referred to without its name, 160 | `repair112` | 22% | 66% | 11% | 11 | 6 |
| | trial without placeholders | 64% | 11% | 25% | 39 | 54 |
| | trial with placeholders | 68% | 7% | 25% | **43** | 55 |

| changes to a prepared drawing, 300 | `repair112` | 87% | 8% | 5% | **82** | 267 |
| | trial without placeholders | 43% | 20% | 38% | 5 | 147 |
| | trial with placeholders | 52% | 22% | 27% | 25 | 179 |

In the test of changes a step is also a colour, a shape, a size or a name. The trials never saw the earlier data in the new encoding, so they add nodes where a change is asked: that is what the whole model has to repair.

## A node referred to without its name

- New test, [160 cases](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/cases/context/starts162) of one to three messages on the path of the page, 20 a group, written without sight of training data. `repair112`: 6 of 160; it 2, controls with every node named 4 of 20, the other six groups 0. A node is missing in 119 cases. Today the test shows that the page cannot build these drawings; it cannot yet separate the reference from the building.
- New training material, 300 written conversations (`conv-g` in the batch). Built with today's tools, 92 messages reach the node through a pointing word and the lookup tool (only it, that, the last one) and 485 point at the object directly, so the policy would have to resolve "both", "the other one", "there" or "the one that feeds X" by itself. That is the gap a register of candidates in the world state has to close.

## Observed

- The policy learns 500 rows by heart, so it is not too small to fit. Training longer on the same rows does not help wordings never trained; doubling the number of wordings adds about 5 in 100.
- On a wording it has not met, the first tool is usually right. The usual mistake is the name of a new node: a part of the name or extra words.
- The syntax reading of one sentence changes with the names in it: the same in every name version for 106 of 2,337 sentences, and for 1,759 of 2,926 with simple standard names.
- A name is exactly one nominal group of the reading for 66 of 100 names. Only 36 of 100 nominal groups are names.
- My builder dropped every text that asks for nothing, 435 parts and 50 remarks. Round 3 had no such row.
- Names with a number are 43 of 100 test requests of my batch, far more than a visitor would type.
- The text behind 88 of the 127 earlier packs, 178,773 rows, had been left in working folders outside git. It is now in [sop-llm-dataset, batch `repair112`](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/repair112), 125 MiB compressed with the later packs, each file checked against the hash recorded in its pack. With 18 more packs found later it holds 203,542 of the 233,128 rows. The other 21 packs, 29,586 rows, are profile and Knowledge conversations already in that repository, in the batch that wrote them, each row traced by id; the README of the batch names the file of each pack. The packed tensors, 4.9 GiB, are derived and need no copy.
- One version of execution per model replaced the separate switches ([table](models/common/editor-execution.mjs)). `repair112` under version 1 and the trial under version 2 give the same numbers as before the change.
- Two fits at once on this GPU each run at half speed. Fits run one at a time.
- By mistake commit `863be49` added `tools/simulation/contexts98/build.py`, a file of another session. The next commit took it out of the tree; it is still in the history.

Not tested on any round: profile conversations, long stories, browser.
