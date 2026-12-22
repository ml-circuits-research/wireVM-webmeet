# What order74 learned to do after a profile question

The [joint schedule](../order74/schedule.json) contains **zero** drawing-only edits on a populated board after exactly a visitor's opener and a tool question. It contains **15,809** mixed replies in that situation. Every mixed reply teaches the policy to close the question, infer one score, work on the drawing and ask another question, in that order. These are 3,239 plan families with variations. We have no independent measure here of how much that imbalance affects model behavior.

## What the model saw

[Packed counts, transitions, source traces and linked development cases](coverage.json) cover all 96 sources for wireVSS order74, seed 731. Counts are supervised training rows per pass. The joint fit made three passes over the same rows. It inherited trunk59 and a separate final fit adjusted two profile score arguments. The census excludes those earlier and later exposures. See the [training audit](../order74/audit.json) and [job records](../order74/first-panels.json).

| Current supervised program | Total rows | Any prior speech | Prior visitor and assistant | Open question | Immediately after question |
|---|---:|---:|---:|---:|---:|
| Drawing edits without profile operations | 111,064 | 10,650 | 9,447 | 2,257 | 1,667 |
| Drawing edits with profile operations | 15,825 | 15,825 | 15,825 | 15,825 | 15,817 |
| Profile operations without a drawing edit | 19,965 | 18,639 | 18,432 | 18,639 | 13,695 |
| Other, including inspection and clarification | 42,706 | 9,870 | 9,870 | 2,263 | 760 |
| All | 189,560 | 54,984 | 52,885 | 38,984 | 31,939 |

The 2,257 drawing-only rows with a question pending have complete action supervision, including STOP. In the table, an edit-only row has a board write and no profile operation. A mixed row has a board write and at least one profile operation. Of those, 590 come after another visitor turn has intervened. The remaining 1,667 include 1,203 with the assistant question alone and 464 with earlier visitor speech. Only 27 of those 464 start with a node already present. The counts refer to the labels in the accepted training packs. They do not independently certify that every label expresses the visitor's intended meaning.

| History with a question pending | Initial nodes | Edit only | Mixed |
|---|---|---:|---:|
| Assistant question alone, any axis | Any | 1,203 | 0 |
| Assistant question alone, lead | Any | 29 | 0 |
| Assistant question alone, lead | Six | 1 | 0 |
| Visitor opener then assistant question, any axis | Any | 8 | 15,809 |
| Visitor opener then assistant question, any axis | At least one | 0 | 15,809 |
| Visitor opener then assistant question, lead | Six | 0 | 38 |

These subsets overlap. The eight edit-only examples after an opener each create a node on a board with no nodes. The lone six-node example after the lead question alone teaches a lookup followed by removing an unreferenced object. Its trace is line 6,381 of `runs/trunk59/s1/bound54-exchanges-v1/input4.jsonl`. No training example matches that history, axis and node count with the edit families of the 300-case panel. The 29 lead examples and eight opener examples are indexed in `counts.shortExamples`.

The mixed programs in zone A use 3,951 named size edits and zero relative scale operations. The other 16 mixed rows in the schedule begin with a retraction. No mixed row starts with a drawing operation. Zone B teaches 5,942 single edits with prior speech, each without an open question. The [interrupted39 supplement](../../../../tools/simulation/interrupted39/) teaches 4,270 final replies to a question after a node was drawn. The drawing itself is supplied in the history of those rows. None of those 4,270 targets teaches the intervening drawing.

## Multiple operations and transfer

Of 71,986 rows with at least two drawing writes, 9,916 contain prior speech. Among those with a pending question, 7,902 are mixed and 439 teach only drawing edits. Of the latter, 32 have prior visitor speech. All 7,902 mixed examples with multiple writes have exactly two. An object lookup followed by an edit counts as **one** drawing write.

In the [seen transfer panel](../lookup41/wireVSS-order74-transfer.json) the same weights solved 58 of 72 single-goal messages, 17 of 42 two-goal messages and 12 of 30 three-goal messages in full. The [raw decisions](../lookup41/wireVSS-order74-transfer.jsonl.gz) include 147 individual successes among 246 goals. This panel has 48 parents with three label or storage variants each. It includes inspections and remarks. Its goals and training writes have different units.

## Why 219 twice needs context

The [paired lead control](https://github.com/ml-circuits-research/nlu-demo/blob/95af1a2a477dbcdd241b391bab2dd3b3a5d48e72/benchmarks/webmeet/results/context/parameters79/order74/open-question/paired.json) starts with a single prepared question on the lead axis and six nodes. The comparison starts with the same six nodes and no interview. These are the original visible development results before parameter corrections. All 300 actual ordered syntax hashes agree after checking the four cached digest differences against the [transport receipt](../order74/transport-diagram.json).

| Group, 50 each | No question, pass | Lead, pass | Gained | Lost | Lead changed profile | Lead assigned scores |
|---|---:|---:|---:|---:|---:|---:|
| Colour | 37 | 37 | 4 | 4 | 2 | 2 |
| Rename | 30 | 30 | 3 | 3 | 3 | 3 |
| Connect | 32 | 31 | 2 | 3 | 3 | 1 |
| Scale | 38 | 39 | 2 | 1 | 2 | 0 |
| Shape | 45 | 44 | 0 | 1 | 1 | 0 |
| Two edits | 37 | 38 | 4 | 3 | 2 | 2 |
| All | 219 | 219 | 15 | 15 | 13 | 8 |

204 requests pass in both runs. The policy chose the same calls 228 times. With the question open, 223 boards were exact and four of those also changed the profile. Eight messages led to nine observations. Without the question, one different message changed the profile. [Closed raw decisions](https://github.com/ml-circuits-research/nlu-demo/blob/95af1a2a477dbcdd241b391bab2dd3b3a5d48e72/benchmarks/webmeet/results/context/stories35/controls/wireVSS-mass38-order74-731/diagram.jsonl) and [open raw decisions](https://github.com/ml-circuits-research/nlu-demo/blob/95af1a2a477dbcdd241b391bab2dd3b3a5d48e72/benchmarks/webmeet/results/context/parameters79/order74/open-question/lead.jsonl.gz) retain all trials.

The [separate reply diagnostic](https://github.com/ml-circuits-research/nlu-demo/blob/95af1a2a477dbcdd241b391bab2dd3b3a5d48e72/benchmarks/webmeet/results/context/mass38/replies41/order74.json) measures the reverse direction. Out of 91 confirmed answers, the requested direction was correct 35 times with the question alone, 55 after the real opener and 58 after a drawing. In these same conditions the model recorded some observation on 12, 13 and 12 of the 13 replies with no confirmed evidence for the requested axis. A different axis could be valid. This diagnostic only predicts the final reply.

## Next experiment

Take training-only boards and questions, preserving the same labels, coordinates and tool reply for each set of alternatives. Use independent messages asking for an edit alone, answering the question alone and doing both. Repeat those situations with a preset question and a real opener. Supervise the intermediate edit with no profile action and a STOP, then train a later answer on the resulting board with the original question still open. Include relative growing and shrinking, independent two- and three-edit messages, and examples where the request mentions the drawing first. Verify each branch in the executor before packing. Keep whole families together when splitting.

Compare against the same parent with matched training budget. Count board correctness, unwanted profile changes, score direction on the later reply and both goals on mixed messages separately. Reserve new, independently worded families for evaluation. These existing controls have been inspected and cannot establish performance on unseen visitors.

## Reproduction

Run `python3 -B tools/simulation/context84/audit.py` from the wireVM-webmeet root with NumPy and the retained local training packs. The [script](../../../../tools/simulation/context84/audit.py) checks the report byte for byte. The optional `--write` creates it only if absent. It performs no inference, training or regrading.

The script verifies schedule, manifest, trace, positive training weight and active operation counts, including all 57 explicit pack hashes in the schedule. The remaining packs have trace and operation checks. Of 903,320 recorded decisions per pass, 477 are masked. For each example the script reads the packed state and channel speakers before the first predicted operation, resolves question and answer references, and checks whether the outstanding question was issued on the most recent completed turn. It excludes search and selection from writes. History means previous speech represented in the input, separate from board and profile state. Row counts do not include loss weighting or the number of training authors. No new requests were run.
