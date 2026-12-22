# What the profiling policy saw after a drawing interruption

Both models scored the visible English development replies in the [interruption panel](../../../../../nlu-demo/benchmarks/webmeet/scripts/context/interruptions.mjs). The runner asked a real interview question on a prepared board, let the model handle an edit, then presented the visitor's first reply if readable and still applicable. Every resulting board had 3–8 objects, one pending question and no observations. The first question came from a fixture. There was no opening visitor message. All edits committed except two in toolVSS query. The [audit](interruption-audit.json) identifies each raw log and model by path and SHA-256, with subgroups by direction, domain and object count.

## Direction on 108 trials

Correct and opposite use the first new score on the requested axis and the visitor plan's direction. A score of 3 is neutral. The conditional percentage divides correct by correct plus opposite. Each of the six groups includes one unreadable reply. Failures include the unreadable reply and any rejected or uninvoked reply. Failures and closes with zero new observations are **subsets** of missing axis scores.

| Model | Stage | Correct | Opposite | Correct among directional scores | Neutral | Missing axis | Of which failures | Of which closed empty | Closed empty high / low |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS | query | 48 | 38 | 55.81% | 8 | 14 | 6 | 6 | 2 / 4 |
| toolVSS | pilot | 12 | 8 | 60.00% | 0 | 88 | 3 | 82 | 37 / 45 |
| toolVSS | pairs | 44 | 24 | 64.71% | 0 | 40 | 1 | 38 | 17 / 21 |
| wireVSS | query | 60 | 47 | 56.07% | 0 | 1 | 1 | 0 | 0 / 0 |
| wireVSS | pilot | 49 | 34 | 59.04% | 1 | 24 | 1 | 22 | 11 / 11 |
| wireVSS | pairs | 58 | 38 | 60.42% | 1 | 11 | 1 | 9 | 2 / 7 |

One toolVSS pilot reply and one wireVSS pairs reply closed and scored only another axis. This explains the difference from the published “closed first” counts. No ground truth for extra axes is available on this panel.

wireVSS pairs gave 4 on 86 of its 97 requested-axis scores. It got 51 of 54 high and 7 of 54 low cases right. For 33 of the 54 axes, the model assigned identical numeric scores to the opposite-direction visitors. It got both directions right on seven axes, down from 17 at query. The two visitors may have different boards and histories. A conditional percentage alone hides the preference for one direction and the number of missing answers.

## Training context

The [offline census](../../../../tools/simulation/conversationPlans38/interruption_audit.py) checks the packed input4 traces, decision masks, actual operation counts and model receipts. It reads object and question types from the world prefix, resolves the close pointer to the question's axis and checks the score pointer against that axis. Board presence here means at least one encoded node, edge, group or object. Counts below use one pass through each stage's continuation, restricted to rows with a profile call. Rows are shared by both strategies. Query and pairs made three passes each, pilot one. Pairs continued query. Pilot continued joint.

| Stage | Rows, no object | Rows, objects | Asked scores, no object | Asked scores, objects | Inferred on asked axis, objects | Same interruption sequence |
|---|---:|---:|---:|---:|---:|---:|
| query | 5,235 | 480 | 4,890 | 257 | 109 | 13 |
| pilot | 7,387 | 480 | 4,890 | 257 | 109 | 13 |
| pairs | 10,088 | 909 | 6,861 | 525 | 377 | 13 |

Only 13 rows per pass had one question, no earlier answer, objects and the sequence assistant question → user drawing → assistant reply. All 13 join to [older training receipts](../interleaved/interleaved.jsonl) by syntax and action digests. Eight observe the requested axis, two infer it (both score 4), two only score other axes and one has a supervised no-score choice. In the broader older corpus 99 missing annotations have a masked choice after closing and are excluded from supervised abstention counts.

* The newer 2,129 explicit ratings, 2,118 single-axis inferences, 1,971 multi-axis inferences, 1,720 no-evidence replies and 432 refusals each follow one visitor opener and one actual tool question on an empty board. Single-axis inference has 422, 425, 424, 421 and 426 examples for scores 1 through 5. The no-evidence pack has 1,719 distinct syntax readings and the refusal pack has 411.
* Each of the 429 returns follows an earlier explicit answer, a withdrawal with a declined question and switch, then a drawing. All 429 have exactly one object, three questions and eight previous speaker turns when returning. They teach 268 inferences and 161 unscored answers. The initial explicit reply is context at this point and already trained elsewhere.
* The flows pack supplies only eight replacements of earlier scores and eight further withdrawals. Each follows an earlier answer on a one-object board. A withdrawal without a replacement teaches a different operation sequence.

The median size of the current SOP reading is 48 syntax wires for single-axis inference, 20 for no-evidence replies and 24 for the 107 readable development replies. For pairs, both models had a median of 22 on empty closes. The medians on committed scores were 25.5 for toolVSS and 25 for wireVSS. Training sizes count the current profile source wires, one per syntax wire. Development sizes count the recorded reader's syntax lines.

These are associations on inspected data. A useful controlled comparison would replay training-only answers of opposite directions and no-evidence answers after the same real question and drawing edit, with varied lengths and the actual assistant reply retained. Hold the parent, schedule and visitor split fixed. Compare both directions and all missing outcomes. The existing panel cannot establish whether extra scores were justified.

## Reproduction

From wireVM-webmeet with the original packed training inputs in runs and sibling repositories available, run the following commands. They only read files.

```sh
python3 -B tools/simulation/conversationPlans38/interruption_audit.py --check
python3 -B tools/simulation/conversationPlans38/interruption_audit.py --stage pairs
python3 -B tools/simulation/conversationPlans38/interruption_audit.py --stage arrows --mode wireVSS
```

The stage option also works with names or another mass38 stage after its interruption logs finish. It needs the raw controls and development readings only. Python requires NumPy.
