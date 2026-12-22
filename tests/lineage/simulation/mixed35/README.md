# Mixed35 coverage and limitations

[The scripts](../../../../tools/simulation/mixed35/) replay annotated training records with an unweighted executor. The [job ledger](jobs.json) gives worker IDs, commands, timing, output and log digests. The separate Claude Code request for three new inquiry answers is in `sop-llm-dataset/datasets/common/simulation/batches/mixed35/annotation/subscription/`, job `gpu-ac13f979dd53`. No policy was evaluated.

| Cumulative audit | Turns | Missing high or low cells out of 108 | Answer with a drawing |
| --- | ---: | ---: | ---: |
| [14 long stories](original.json) | 220 | 51 | 62 |
| [With matched suffixes](paired.json) | 360 | 40 | 104 |
| [With short alternatives](extended.json) | 421 | 1 | 136 |
| [With the blind-rated inquiry family](all.json) | 426 | 0 | 139 |

Each count comes from the corresponding accepted records identified by the uncompressed file digests in the summaries. All were available to the authors. Of 426 turns, 223 have both types of action. That includes asking a new question while editing and correcting a stated value. Only 139 answer a question and draw together. There are 102 high, 93 low and 34 uninformative replies to an open question. Another 21 explicitly decline. Across 266 turns with a previously touched node still present, 129 refer to one. There are 56 shape changes to existing nodes. Results include 14 delayed answers on already rated dimensions and 14 actual retraction calls. The 31 openings comprise 19 interview-only, eight drawing-only and four mixed openings.

## Read the ledger

Every summary has a same-name compressed JSON file. Its arrays retain all cells, including zero counts, for the menu in [menu.json](menu.json). The columns are program facts including operation, first and last operation, argument constants, other pointers and position presence. Each situation row gives its denominator, counts and reason codes. Separate arrays give the operation-conditioned argument counts and the counts of each operation and argument at each observed position. Position numbers start at one and include STOP. The unvisited tail is stored as a zero range.

The world facts come from typed classes, open and scored questions, previous node references, the board and its property multiplicities, and the turn index. The table flags fewer than 2% or more than 98% with at least 100 opportunities. Reason codes expand to a verdict and rationale in the compressed file. Repeated occurrences count once per turn in the situation matrix, and individually in `occurrences`.

```sh
I=wireVM-webmeet/tools/simulation/mixed35/inspect.mjs
node "$I" all summary
node "$I" all axis
node "$I" all pending
node "$I" all pair previousNodePresent=yes reusePreviousNode
node "$I" all pair questionOpen=yes tool.profile-close
node "$I" all position 2 tool.draw
node "$I" all arguments all tool.profile-infer.score
```

## What could flatter this result

The 426 messages differ as complete strings. They reuse prior passages, questions, alternative branches and voices. Eighty directional cells have just one distinct supporting answer. Forty axes lack an unknown example. The visitor-specific question order keeps approved answers aligned. It says nothing about learning an interview strategy. The labels confirm direction on the prompted axis only. One direct correction changes two numeric ratings. No narrative independently establishes two inferred scores here.

**No fit is cleared by this audit.** The editor still has 102 empty operation or pointer rows marked wanted. These rows need checking in the actual wider mix before training. The ledger treats unrelated combinations of specific object attributes, positions and topics as outside this cohort's quotas. This is a local design judgment. It is not evidence that these combinations are impossible or harmless for a new policy.
