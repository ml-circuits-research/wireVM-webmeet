# Multi-edit drawing on visible development requests

**The main failure depends on what happened earlier in the message.** In transfer, wireVSS order74 produced no editing call in 19 of 72 multi-edit requests. These 19 messages account for 42 of 49 missing operations. Once the first edit succeeded, later errors often involved exchanging two values or reversing an arrow. On the broader parameters79 boards, missing operations persisted even after a correct start.

These are archived, inspected development runs of wireVSS, seed 731, with optional parameter corrections off. No new inference ran. The original evaluator decides whether the final board and whole request succeeded. This audit adds a diagnosis of the calls behind each result.

## Whole requests

[Transfer](transfer.json) has 36 single edits, 42 doubles, 30 triples and 36 controls. Each of 48 prompts has an original, a label swap and a storage permutation. Only 24 prompts ask for multiple edits. In [parameters79](parameters79.json), the [property](properties.json), [arrow](arrow.json) and [size](size.json) panels together have 200 single edits, 33 doubles, 22 triples and 45 controls. These separate panels use different prompts, boards and grading details.

| Panel | wireVSS | One edit | Two edits | Three edits | All multi | Multi with extra state changes | Multi with wrong requested fields |
|---|---|---:|---:|---:|---:|---:|---:|
| Transfer | base77 | 24/36 | 16/42 | 12/30 | 28/72 | 12/72 | 8/72 |
| Transfer | reading77 | 20/36 | 16/42 | 8/30 | 24/72 | 13/72 | 10/72 |
| Transfer | order74 | 25/36 | 17/42 | 12/30 | 29/72 | 9/72 | 8/72 |
| Parameters | base77 | 80/200 | 11/33 | 3/22 | 14/55 | 11/55 | 1/55 |
| Parameters | reading77 | 64/200 | 8/33 | 3/22 | 11/55 | 11/55 | 5/55 |
| Parameters | order74 | 81/200 | 12/33 | 6/22 | 18/55 | 15/55 | 3/55 |

Each transfer model passed 33 of 36 inspection and remark controls, included in the original totals of 85, 77 and 87 out of 144. The controls changed the board in 3, 3 and 0 cases. The parameters controls changed the board in 8, 4 and 5 cases respectively. They are outside the edit denominators.

Against reading77, order74 gained seven and lost two multi-edit messages on transfer. It gained eight and lost one on parameters. Against base77 the counts were four gains and three losses on transfer, nine gains and five losses on parameters. The exact IDs and the per-position transitions are in each report under `order74_vs`. This comparison is between archived runs. The reader setting changes between base77 and reading77. Between reading77 and order74 the training data changes.

## Which requested effects were missing?

These counts are per goal within multi-edit messages. A missing operation means the trace did not contain enough calls of the requested tool type to cover all goals. A set call on the wrong property counts as an argument error. Each call can account for only one goal.

| Panel | wireVSS | Requested | On final board | Missing operation | Wrong arguments | Exact call without final effect | Unassigned edit calls |
|---|---|---:|---:|---:|---:|---:|---:|
| Transfer | base77 | 174 | 86 | 54 | 31 | 3 | 1 |
| Transfer | reading77 | 174 | 78 | 57 | 39 | 0 | 8 |
| Transfer | order74 | 174 | 89 | 49 | 36 | 0 | 3 |
| Parameters | base77 | 132 | 55 | 64 | 13 | 0 | 20 |
| Parameters | reading77 | 132 | 50 | 63 | 19 | 0 | 15 |
| Parameters | order74 | 132 | 65 | 45 | 21 | 1 | 21 |

The last column measures attempted calls outside the assignment. Additional state changes are measured separately above. A reversed arrow, for instance, is one argument failure and an unrequested edge on the final board. Failed attempts, duplicates and corrections of earlier mistakes can leave no extra state. Repeated attempts with identical typed arguments occurred in six transfer and eight parameters multi-edit messages for order74.

- **Transfer order74.** Of the 49 missing operations, 36 were in traces ending with a question, six ended with an acknowledgement and seven followed at least one edit without a question. Among 45 requested arrows, 22 landed, 12 lacked a call, nine were reversed and two collapsed to one node. Of 129 colour goals, 67 landed, 37 lacked a call and 25 had incompatible node and colour arguments. In 20 of these 25, the predicted value belonged to another goal in the same message under the position-based attribution.
- **Parameters order74.** Of 45 missing operations, 23 occurred with questions, ten with interruptions and twelve with neither. For the 22 missing arrows, six had neither endpoint in a successful lookup, twelve had one endpoint and four had both. Across 23 missing one-object operations, 17 lacked a successful lookup of the intended object. These are observed associations. A tool can also address a node directly and a lookup can be for another goal. The model emitted no dimensions call for the three requests that needed one.

## Did the model forget a later instruction?

Each cell below counts the later effect on the final board **given that every earlier requested effect was present**. These are conditional counts. A later miss can occur after a successful prefix even if the model continued to emit edits.

| Panel | wireVSS | Second of two | Second of three | Third after both |
|---|---|---:|---:|---:|
| Transfer | base77 | 16/23 | 12/15 | 12/12 |
| Transfer | reading77 | 16/23 | 8/10 | 8/8 |
| Transfer | order74 | 17/24 | 12/18 | 12/12 |
| Parameters | base77 | 12/21 | 4/11 | 3/4 |
| Parameters | reading77 | 8/17 | 5/12 | 3/5 |
| Parameters | order74 | 14/22 | 7/12 | 6/7 |

For **transfer order74**, four of seven second-edit failures in doubles reversed the endpoints. The other three emitted no subsequent edit and all came from the same prompt family, `transfer41-46`. In triples, six second edits failed after a correct first edit, all through argument errors. Position three succeeded in 16/30 overall, 16/20 with either earlier effect present, and 12/12 with both. Only two of ten triple prompt families passed in all three variants. Three variants of `transfer41-07` repeated the second wrong edit in place of the third. The 12/12 result selects a relatively easy subset.

For **parameters order74**, after a successful first edit in doubles, six of eight misses lacked the required next tool and two had argument errors. In triples three of five second-edit failures lacked a matching tool and two had wrong targets. Position three succeeded in 8/22 overall, 7/13 with either earlier effect and 6/7 with both. On the stricter condition that the first two editing calls were exactly right and their effects survived, the last action succeeded in 6/6. In the other case, `arrow-080`, an unrequested node appeared between two correct edits, then a question ended the trace.

## Training experiments suggested by the traces

1. Collect fresh plans sharing the same first edit and board but requiring one, two or three changes. Vary the remaining action, role and text order independently, including arrow followed by a property change. Train on the actual executor feedback after each call, with the correct stop and continuation examples paired. Keep the visible audit prompts and all their variants out of training.
2. Pair a valid second reference with an unresolved one on a sibling board. Include repeated disambiguation histories that end in the intended edit. Track actions emitted after valid references separately from appropriate questions and unrequested edits after true ambiguity.
3. Hold the objects constant while exchanging colours, reversing endpoints or transferring the same operation to a different object. Keep the set of argument values identical across paired examples. Measure exact effects plus strict call order and unwanted changes on independently written prompts. Compare the changes separately using the same parent weights and reader.

## Audit method and limitations

The audit reads only the four visible fixtures and twelve archived runs listed with their hashes in [sources.json](sources.json). [records.jsonl.gz](records.jsonl.gz) gives each request's ID, ordered calls, proposed edits, goal assignments, final effects and additional changes. [histories.json](histories.json) breaks down missing tools, successful lookups and prefix histories. Reproduce both from the root of wireVM-webmeet with its sibling nlu-demo present.

```sh
python3 -B tools/simulation/chains84/audit.py
python3 -B tools/simulation/chains84/histories.py
```

- These are one-turn requests on prepared boards. The histories show the call sequence within each turn. No earlier conversation turns or hidden model states were captured. Parameters includes focus and per-call receipts. Transfer has calls and final board only, so failed versus skipped attempts cannot be fully distinguished. The archive records different transfer driver hashes for base77 and the other two runs.
- The audit keeps the original exact-message decision and per-goal result. It separately checks the final colour and arrow effects in transfer. Missing tool counts come from the multiset of requested and emitted tools. To attach failures to individual goals the script maximizes exact calls, then same actions, then same tools, then proximity to request order. It checks the totals against the tool and action multisets. Repeated tools make attribution uncertain. On order74 transfer the 25 colour argument errors split into 15 wrong values, five wrong targets and five wrong pairs by position. Prioritizing target agreement instead yields 22 wrong values and three wrong targets. Prioritizing value agreement reverses that split. The robust finding is the lost association.
- Extra state means a new unrequested edge or a changed field, object or layout outside the requested effects. A wrong value on an intended field is separate. The parameters grader also flags excess revision counts, recorded separately here. `priorAny` and `priorAll` condition on final effects. `priorStrict` additionally requires each preceding editing call in order with literal arguments. Lookup histories count distinct requested nodes found anywhere before an assigned attempt, or anywhere in the trace if the tool is absent.
- Multiple variants of a transfer prompt are dependent. Parameters mixes more operation types and only 55 multi-edit messages. This audit describes these visible runs and cannot establish a causal mechanism, generalization to unseen wording, or long-term conversational memory.
