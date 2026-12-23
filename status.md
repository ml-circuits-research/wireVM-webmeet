# Status · 23 December 2026, 13:30

Rewritten each time. Next steps are in [PLAN.md](PLAN.md), the other session's answer in [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release. Splitter `boundary92`, lookup `place111`, tool rules `name`, `arrow`, `property`, `size`. The new tool rules below are off.

## Models

| Model | Weights | Settings measured | State |
| --- | --- | --- | --- |
| `repair112` | [candidates/mass38](models/wireVSS/weights/candidates/mass38) | as on the page | public |
| round 3 of starts162 | not in git yet, registration is the first step of the plan | splitter retrained ([cutter-r3](tests/lineage/simulation/starts162/cutter-r3.json)), `place111`, page rules plus whole names, arrow pairs, reuse of an existing node, a plain statement instead of a question for a missing name | **rejected**, see below |
| round 4 of starts162 | training, ends around 14:00 | same as round 3 | expected to fail for the same reason |

## Measured on the path of the page

Same splitting, tools and rules as the page, run in Node, not through the built page. Reader build `99f42993`. One setting differs from the page for both models: a name that is not on the drawing gets a plain statement instead of a question. Exact results.

| Test | `repair112` | round 3 |
| --- | ---: | ---: |
| 200 new drawing requests | 62 | 108 |
| of which 75 graphs from an empty drawing | 0 | 23 |
| 300 changes to a prepared drawing | 266 | 255 |
| 268 taught wordings with new names | 23 | 155 |

## Measured with the earlier suites

[Original programs, cases and graders](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/regression162), splitter `joint93`, page rules, none of the new rules, reader `0ebcc5f7`. `repair112` reproduces its recorded numbers.

| Test | `repair112` | round 3 |
| --- | ---: | ---: |
| 100 short messages, 30 of them remarks | 74 | **60** |
| 100 messages with several separate requests | 45 | **36** |
| 100 messages with requests that depend on each other | 45 | 46 |
| **messages with a change nobody asked for**, same three sets | 12 · 11 · 14 | **35 · 40 · 39** |
| size, arrow, property requests, 100 each | 50 · 39 · 50 | 56 · 49 · 65 |
| 300 changes, no splitter and no rules | 239 | 244 |
| Knowledge, 215 single questions | 209 | 212 |
| Knowledge, 124 turns of mixed conversations | 108 | 110 |

## What this means

Round 3 draws more and also draws what nobody asked for: "We used black last time and nobody could see the lettering" adds a node "nobody". None of the 33,526 new training rows shows a text with nothing to do, and 20,446 create a node. My own tests did not show it because 15 of 200 requests are remarks.

Not tested on round 3: profile conversations, long stories, browser. The 200 requests were used to choose between rounds, so they cannot support a final claim.
