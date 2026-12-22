# Exact names and colours in matched training plans

This variant uses the same 3,309 and 2,195 training requests as the colour lookup and two-endpoint experiments. The compiler verifies identical IDs, family assignments, messages, SOP readings, boards, replies and original edit calls in their original order. It reads no development input. The learner still has to select every lookup, argument, edit and stop.

## Reproduction

First produce the [original training streams](README.md) and [two-lookup arrow streams](arrows.md). Run the following from the repository root through pworker in CPU mode. The balanced and fresh passes are independent.

```sh
node tools/simulation/find39/names.mjs balanced
node tools/simulation/find39/names.mjs fresh
node tools/simulation/find39/name-check.mjs balanced
node tools/simulation/find39/name-check.mjs fresh
node tools/simulation/find39/name-report.mjs
```

The new files in `runs/find39` are `name-balanced.jsonl` and `name-fresh.jsonl`. Each replaces its corresponding training stream for this comparison. Keep just one label per original request. The [hash ledger](../../../tests/lineage/simulation/find39/name-replay.json) records the original colour lookup streams in `sources.*.sha`, the prior name and arrow variants in `priorSha` and `controlSha`, and the final streams in `output`. The `order` hash covers each ordered list of ID and parent pairs.

## Rules for training labels

- The compiler reads the assigned object IDs and original scene. It proposes the exact existing label for a named node, including every word. A colour assignment uses the exact original colour. Creation and position requests retain their existing programs.
- For edits on two distinct targets, the first lookup precedes the first edit. The second lookup follows that edit. For the earlier property pairs the proposed references are the first edited object's colour and the second object's name. This is a label assumption. A property assignment by itself cannot tell whether the author used colour, shape, or a different description.
- Arrows retain the verified searches for source and destination in that order. A preceding edit gets its own name lookup where possible. A lookup must have an exact current literal and return a unique reference to the right object at that step. When the whole proposal cannot execute, the earlier verified program is replayed unchanged. This only concerns training. It introduces no retry during prediction.
- The [balanced](../../../tests/lineage/simulation/find39/name-balanced.jsonl.gz) and [fresh](../../../tests/lineage/simulation/find39/name-fresh.jsonl.gz) ledgers retain all IDs, each assigned value and its word availability, failures, final search results, stop target and scene hash. Changed rows carry the replacement calls, action targets and actual reply reading.

## Counts

Pworker job `gpu-2a233141b757` checked all 5,504 programs with the typed input4 executor and existing rVSS readings. No fitted policy selected these labels. Every completed query returned a singleton pointing to the assigned node. All 712 previously verified arrow endpoint pairs remained intact.

| Request type | Considered | Complete proposed plan | Earlier plan retained after missing literal |
|---|---:|---:|---:|
| Single edit by name | 1,574 | 1,555 | 19 |
| Single edit by colour | 811 | 793 | 18 |
| Two named targets | 622 | 604 | 18 |
| Colour then name | 41 | 4 | 37 |
| Standalone arrow by names or colour and name | 616 | 616 | 0 |
| Named edit then arrow | 96 | 95 | 1 |
| Total | 3,760 | 3,667 | 93 |

The other 1,744 requests are 500 creations and 1,244 positional plans. The final variant changes 2,302 rows compared with the two-endpoint variant. It contains 5,083 successful lookups, 4,094 by name and 989 by colour.

| Two-word name slots | Assigned | Full literal available | Both words individually only | Neither individual word nor phrase | Passed whole | Passed one word |
|---|---:|---:|---:|---:|---:|---:|
| Single edits | 477 | 458 | 17 | 2 | 458 | 0 |
| Two targets | 623 | 593 | 18 | 12 | 592 | 0 |
| All roles including arrows | 1,373 | 1,323 | 36 | 14 | 1,322 | 0 |

One available phrase belongs to a two-target request where the other reference was unavailable. Zero partial queries is a property of the verified training labels. The rate at inference requires a separate measurement.

Pworker job `gpu-5ca5ef6fa232` independently replayed the exported streams. Every row finished at the expected scene with the original reply, a legal stop and no pending action. The first audit also compared raw JSON hashes directly. The legacy boards serialize connector properties before the coordinates, while the current executor puts those properties last. This changes the serialized bytes on all 3,309 balanced rows. The independent check requires full object equality and records both original and replay hashes for the final audit. All 2,195 fresh rows also have byte-identical scene serializations.

## What could flatter the result

These are training inputs. The compiler already has the assigned object IDs and writing briefs. Availability of a literal in a nominal phrase and successful execution cannot establish that the wording unambiguously requests the plan or that a model will choose the same arguments. The 37 failures in 41 mixed two-target requests particularly limit what that category can teach.
