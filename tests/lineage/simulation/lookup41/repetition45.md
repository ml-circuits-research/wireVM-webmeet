# Repeated wording in drawing requests

This is an offline comparison of training text. Each message counts once, including a request with several sentences. No model, executor or evaluation data enters the calculation.

## Same boards, same requested actions

Both writers produced an accepted message for 10,464 identical board IDs. For each board, compare the first accepted scripted variant in receipt order with the Opus message. This comparison includes exact matches removed from the final training schedule. The two writers gave the same normalized message on 1,450/10,464 (13.9%) boards and the same masked wording on 1,565/10,464 (15.0%).

| Source | Messages | Unique full | Unique masked | Most common | Share wording globally | Share within family | Equal pairs within family |
|---|---:|---:|---:|---:|---:|---:|---:|
| Scripted | 10,464 | 9,951 | 3,288 | 441 | 7,762/10,464 (74.2%) | 4,331/5,989 (72.3%) | 4,409/7,103 (62.1%) |
| Opus | 10,464 | 10,330 | 4,861 | 335 | 6,326/10,464 (60.5%) | 1,630/5,989 (27.2%) | 1,180/7,103 (16.6%) |

| Source | Messages | Unique full | Unique masked | Most common | Share wording globally | Share within family | Equal pairs within family |
|---|---:|---:|---:|---:|---:|---:|---:|
| Scripted · 0 edits | 1,054 | 898 | 14 | 441 | 1,051/1,054 (99.7%) | 759/771 (98.4%) | 815/1,074 (75.9%) |
| Opus · 0 edits | 1,054 | 999 | 126 | 333 | 988/1,054 (93.7%) | 361/771 (46.8%) | 288/1,074 (26.8%) |
| Scripted · 1 edit | 5,185 | 4,828 | 210 | 440 | 5,104/5,185 (98.4%) | 3,392/3,666 (92.5%) | 3,492/4,992 (70.0%) |
| Opus · 1 edit | 5,185 | 5,106 | 931 | 335 | 4,663/5,185 (89.9%) | 1,232/3,666 (33.6%) | 872/4,992 (17.5%) |
| Scripted · 2 edits | 1,724 | 1,724 | 846 | 20 | 1,100/1,724 (63.8%) | 124/328 (37.8%) | 74/425 (17.4%) |
| Opus · 2 edits | 1,724 | 1,724 | 1,353 | 10 | 579/1,724 (33.6%) | 25/328 (7.6%) | 14/425 (3.3%) |
| Scripted · 3 edits | 2,501 | 2,501 | 2,218 | 5 | 507/2,501 (20.3%) | 56/1,224 (4.6%) | 28/612 (4.6%) |
| Opus · 3 edits | 2,501 | 2,501 | 2,451 | 3 | 96/2,501 (3.8%) | 12/1,224 (1.0%) | 6/612 (1.0%) |

## Earlier admitted messages and new offers

The earlier rows reconstruct the archived [schedule](schedule.json) from the replay receipts in `sop-llm-dataset/datasets/common/simulation/batches/lookup41/receipts`. Rows, writers, parent counts, identities of retained boards and action counts agree with the manifests. In receipt order, 1,581 accepted Opus messages duplicated an earlier scripted message on the same board and were excluded before the fit. This gives Opus an advantage in the admitted-only comparison. The new offers are counted before admission, execution or deduplication.

| Source | Messages | Unique full | Unique masked | Most common | Share wording globally | Share within family | Equal pairs within family |
|---|---:|---:|---:|---:|---:|---:|---:|
| All admitted | 48,062 | 46,015 | 21,733 | 579 | 29,420/48,062 (61.2%) | 11,313/47,171 (24.0%) | 13,334/288,736 (4.6%) |
| Scripted | 38,702 | 36,746 | 16,731 | 445 | 24,382/38,702 (63.0%) | 9,785/36,631 (26.7%) | 11,973/218,274 (5.5%) |
| Opus admitted | 9,360 | 9,294 | 5,114 | 215 | 4,995/9,360 (53.4%) | 793/4,937 (16.1%) | 492/4,909 (10.0%) |
| Opus offered | 35,003 | 34,072 | 23,535 | 294 | 14,499/35,003 (41.4%) | 7,571/34,177 (22.2%) | 8,347/207,847 (4.0%) |

| Source | Families | At least two messages | Repeated wording in family | Rows after first globally | Rows after first in family |
|---|---:|---:|---:|---:|---:|
| All admitted | 8,720 | 7,829 | 2,229 | 26,329 | 7,284 |
| Scripted | 8,387 | 6,316 | 2,125 | 21,971 | 6,362 |
| Opus admitted | 6,228 | 1,805 | 358 | 4,246 | 427 |
| Opus offered | 5,607 | 4,781 | 1,788 | 11,468 | 4,644 |

### How the counts work

- Full messages are case-folded with whitespace collapsed. Punctuation stays in this count. The JSON also includes a lexical count before substitution, ignoring punctuation.
- Masking uses case-folded alphanumeric runs, with punctuation as separators. Scan left to right and replace the longest exact sequence for an assigned target phrase or a whole board label with `<ref>`. Replace assigned values with `<value>`. A reference wins a tie. For paired controls also mask the topic’s recorded size, colour, background and shape. A sibling inspection identifies the topic of an earlier remark.
- Family means the recorded parent ID plus the ordered requested actions. Board-specific arguments, wording and IDs can vary. A row shares wording when at least one other row has the same masked message. Count both copies. Within-family percentages omit singletons. The pair column counts matching unordered pairs among all possible pairs in the same family.
- The edit counts include requested changes to objects or arrows. Inspect, select and remark are separate from edits. An unresolved target still counts as an intended edit. The JSON also breaks out the total number of actions including those three non-edits.

### Requested edits in the entire collection

| Source | Messages | Unique full | Unique masked | Most common | Share wording globally | Share within family | Equal pairs within family |
|---|---:|---:|---:|---:|---:|---:|---:|
| Scripted · 0 edits | 8,003 | 7,799 | 459 | 444 | 7,784/8,003 (97.3%) | 1,170/7,883 (14.8%) | 1,227/19,833 (6.2%) |
| Scripted · 1 edit | 12,002 | 11,347 | 1,128 | 445 | 11,494/12,002 (95.8%) | 5,125/11,309 (45.3%) | 7,066/78,737 (9.0%) |
| Scripted · 2 edits | 4,465 | 4,322 | 3,153 | 24 | 1,720/4,465 (38.5%) | 577/3,747 (15.4%) | 653/24,964 (2.6%) |
| Scripted · 3 edits | 14,232 | 13,278 | 11,991 | 7 | 3,384/14,232 (23.8%) | 2,913/13,692 (21.3%) | 3,027/94,740 (3.2%) |
| Opus admitted · 0 edits | 567 | 549 | 127 | 66 | 499/567 (88.0%) | 70/406 (17.2%) | 41/385 (10.6%) |
| Opus admitted · 1 edit | 4,303 | 4,255 | 947 | 215 | 3,773/4,303 (87.7%) | 688/2,918 (23.6%) | 432/3,450 (12.5%) |
| Opus admitted · 2 edits | 1,846 | 1,846 | 1,451 | 10 | 617/1,846 (33.4%) | 23/333 (6.9%) | 13/434 (3.0%) |
| Opus admitted · 3 edits | 2,644 | 2,644 | 2,589 | 3 | 106/2,644 (4.0%) | 12/1,280 (0.9%) | 6/640 (0.9%) |
| Opus offered · 0 edits | 8,606 | 8,427 | 5,825 | 294 | 3,190/8,606 (37.1%) | 566/8,495 (6.7%) | 1,033/20,236 (5.1%) |
| Opus offered · 1 edit | 8,915 | 8,394 | 3,106 | 292 | 6,701/8,915 (75.2%) | 2,807/8,214 (34.2%) | 2,915/56,081 (5.2%) |
| Opus offered · 2 edits | 3,462 | 3,422 | 2,621 | 13 | 1,283/3,462 (37.1%) | 924/3,448 (26.8%) | 1,090/19,618 (5.6%) |
| Opus offered · 3 edits | 14,020 | 13,829 | 11,983 | 8 | 3,325/14,020 (23.7%) | 3,274/14,020 (23.4%) | 3,309/111,912 (3.0%) |

### Five examples versus five distinct formulations

For each parent and action sequence, five boards or messages can still repeat the same wording. The last group pools the original Opus admissions with all new offers. It measures potential coverage before checking whether the new messages can be used.

| Source | Families | Five or more messages | Five or more masked forms |
|---|---:|---:|---:|
| Scripted · 0 edits | 1,912 | 204 | 172 |
| Scripted · 1 edit | 2,666 | 922 | 765 |
| Scripted · 2 edits | 1,671 | 100 | 99 |
| Scripted · 3 edits | 2,138 | 765 | 762 |
| Opus admitted · 0 edits | 312 | 0 | 0 |
| Opus admitted · 1 edit | 2,303 | 0 | 0 |
| Opus admitted · 2 edits | 1,609 | 0 | 0 |
| Opus admitted · 3 edits | 2,004 | 0 | 0 |
| Opus offered · 0 edits | 1,803 | 1,531 | 1,443 |
| Opus offered · 1 edit | 2,231 | 509 | 240 |
| Opus offered · 2 edits | 516 | 296 | 225 |
| Opus offered · 3 edits | 1,057 | 831 | 824 |
| Opus pooled · 0 edits | 1,864 | 1,613 | 1,473 |
| Opus pooled · 1 edit | 2,938 | 1,616 | 679 |
| Opus pooled · 2 edits | 1,824 | 515 | 352 |
| Opus pooled · 3 edits | 2,105 | 1,057 | 1,010 |

### Source archives

| Source | Messages | Unique full | Unique masked | Most common | Share wording globally | Share within family | Equal pairs within family |
|---|---:|---:|---:|---:|---:|---:|---:|
| Scripted · compound | 4,116 | 4,116 | 4,004 | 3 | 215/4,116 (5.2%) | 215/4,087 (5.3%) | 121/6,719 (1.8%) |
| Scripted · controls | 5,863 | 5,863 | 345 | 64 | 5,680/5,863 (96.9%) | 250/5,863 (4.3%) | 128/8,746 (1.5%) |
| Scripted · neighbours | 12,626 | 11,292 | 9,840 | 94 | 4,240/12,626 (33.6%) | 3,436/12,625 (27.2%) | 3,010/110,789 (2.7%) |
| Scripted · plans | 8,903 | 8,283 | 351 | 310 | 8,872/8,903 (99.7%) | 4,583/8,889 (51.6%) | 4,686/28,798 (16.3%) |
| Scripted · relative | 7,194 | 7,192 | 3,702 | 146 | 4,065/7,194 (56.5%) | 0/5,148 (0.0%) | 0/2,574 (0.0%) |
| Opus admitted · compound | 1,910 | 1,910 | 1,887 | 3 | 45/1,910 (2.4%) | 35/1,613 (2.2%) | 19/1,074 (1.8%) |
| Opus admitted · plans | 3,468 | 3,403 | 728 | 131 | 3,085/3,468 (89.0%) | 758/3,324 (22.8%) | 473/3,835 (12.3%) |
| Opus admitted · relative | 3,982 | 3,981 | 2,723 | 84 | 1,669/3,982 (41.9%) | n/a | n/a |
| Opus offered · compound45 | 3,588 | 3,575 | 3,500 | 3 | 169/3,588 (4.7%) | 164/3,530 (4.6%) | 91/4,432 (2.1%) |
| Opus offered · controls45 | 7,370 | 7,368 | 5,547 | 224 | 2,114/7,370 (28.7%) | 109/7,370 (1.5%) | 59/14,740 (0.4%) |
| Opus offered · neighbours45 | 14,190 | 13,949 | 10,749 | 70 | 4,986/14,190 (35.1%) | 4,249/14,190 (29.9%) | 5,333/132,940 (4.0%) |
| Opus offered · plans45 | 1,815 | 1,781 | 710 | 74 | 1,326/1,815 (73.1%) | 169/902 (18.7%) | 100/765 (13.1%) |
| Opus offered · relative45 | 8,040 | 7,399 | 3,853 | 227 | 5,012/8,040 (62.3%) | 2,252/8,040 (28.0%) | 1,762/13,920 (12.7%) |

## Delivery of the new Opus offers

| Campaign | Receipts | Assigned | Messages | Unusable entries |
|---|---:|---:|---:|---:|
| controlauthor45 | 74/74 | 7,370 | 7,370 | 0 |
| closeauthor45 | 143/143 | 14,290 | 14,190 | 100 |
| variationauthor45 | 135/135 | 13,443 | 13,443 | 0 |

The receipt `closeauthor45/part-120.jsonl` contained no complete set of messages. No partial draft entered these counts.

34,998 of 35,003 offered messages contain every distinct required reference and value token sequence under the masking rule. This check cannot verify what the writer meant or what the syntax reader exposes. The JSON lists exceptions.

| New offers compared with | Messages | Same normalized text | Same masked wording | Same masked wording in family |
|---|---:|---:|---:|---:|
| all | 35,003 | 958 | 7,072 | 2,762 |
| codex-grammar | 35,003 | 579 | 2,924 | 1,268 |
| claude-code-opus | 35,003 | 380 | 6,638 | 1,670 |

## Frequent wording examples

For each source and edit count, take the most common masked wording, breaking ties by archive order. Show up to two different messages from different board IDs.

### Scripted

0 edits · 444 occurrences · `inspect the <ref>`

> Inspect the top octagon.
>
> `plans / lookup41-names-0139132178c72ad5-1-v0`

> Inspect the topmost callout.
>
> `plans / lookup41-names-0139132178c72ad5-2-v0`

1 edit · 445 occurrences · `make the <ref> smaller`

> Make the 8th node smaller.
>
> `plans / lookup41-names-0075699cd1c984bf-1-v0`

> Make the 9th node smaller.
>
> `plans / lookup41-names-0075699cd1c984bf-3-v0`

2 edits · 24 occurrences · `make the <ref> bigger change the shape of <ref> to <value>`

> Make the larger red chevron bigger. Change the shape of Monitor Board to arrow.
>
> `compound / lookup41-names-354ca9b0c9f4777f-2-v0`

> Make the large brown node bigger. Change the shape of Sara to square.
>
> `compound / lookup41-names-354ca9b0c9f4777f-3-v0`

3 edits · 7 occurrences · `delete the <ref> draw an arrow from the <ref> to <ref> set the background of the <ref> to <value>`

> Delete the tiny arrow. Draw an arrow from the rectangle to CopperWing. Set the background of the huge cross to blue.
>
> `compound / lookup41-names-375dca7e05efacbf-0-v0`

> Delete the bottom callout. Draw an arrow from the medium node to Esther Rossi. Set the background of the large purple arrow to blue.
>
> `compound / lookup41-names-375dca7e05efacbf-1-v0`

### Opus admitted

0 edits · 66 occurrences · `select the <ref>`

> Select the largest.
>
> `plans / lookup41-names-0f7515cf6641771b-2-vopus`

> Select the leftmost.
>
> `plans / lookup41-names-14c57193ec200db6-2-vopus`

1 edit · 215 occurrences · `shrink the <ref>`

> Shrink the third.
>
> `plans / lookup41-names-0075699cd1c984bf-0-vopus`

> Shrink the 9th node.
>
> `plans / lookup41-names-0075699cd1c984bf-3-vopus`

2 edits · 10 occurrences · `shrink the <ref> and colour <ref> <value>`

> Shrink the tiny navy cross to the left of the small magenta rounded node, and colour CourierPlenary magenta.
>
> `relative / relative41-07b8f76cee17303b-6-vopus`

> Shrink the orange node above the red chevron and colour Pciorya44 pink.
>
> `relative / relative41-1d024949a332757a-6-vopus`

3 edits · 3 occurrences · `grow the <ref> colour the <ref> <value> and rename <ref> to <value>`

> Grow the medium green, colour the fourth from the right magenta, and rename 1st to San Jose.
>
> `compound / lookup41-names-1abfd1d05f128341-0-vopus`

> Grow the far left violet note, colour the ellipse grey, and rename Malik B510 to Zagreb.
>
> `compound / lookup41-names-1abfd1d05f128341-1-vopus`

### Opus offered

0 edits · 294 occurrences · `select the <ref>`

> Select the orange pentagon on the left of the 2nd magenta node from the right.
>
> `relative45 / relative41-cd025a61ceaa76bb-board45-0`

> Select the fourth callout from the left.
>
> `plans45 / lookup41-names-27f0fad11c58045f-board45-0`

1 edit · 292 occurrences · `rename the <ref> to <value>`

> Rename the large purple circle over the pink document to "Service".
>
> `relative45 / relative41-2b1ec0b1880a5e19-board45-0`

> Rename the bottom node left of the 2nd grey node from the right to Atanlarota72.
>
> `relative45 / relative41-4da979c48b30fee6-board45-0`

2 edits · 13 occurrences · `grow the <ref> then set <ref> to <value>`

> Grow the tiny green octagon, then set QuyXiyae to large.
>
> `neighbours45 / lookup41-neighbour-d78041d4b447d791-0-w2`

> Grow the top magenta database, then set Sv74Nf94 to medium.
>
> `neighbours45 / lookup41-neighbour-5c392fc7798a5a4a-0-w4`

3 edits · 8 occurrences · `shrink the <ref> rename <ref> to <value> and copy the <ref>`

> Shrink the larger node, rename Fl41Io91 to Veniv Zoboi, and copy the 10th node from the right.
>
> `neighbours45 / lookup41-neighbour-d6b41b97ca482e4a-1-w0`

> Shrink the larger node, rename Petipoxi to Zavao Yg10B, and copy the 10th node from the right.
>
> `neighbours45 / lookup41-neighbour-d6b41b97ca482e4a-1-w2`

## What could flatter a writer

Longer messages offer more ways to change a word. A unique ending can hide repeated clauses. A short direction can be the clearest way to ask for an edit. Masking collapses names and descriptions even where they express different concepts, and a board label may coincide with ordinary prose. An omitted or rephrased slot can make an offer appear novel. Family sizes and action mixtures differ. Even the matched comparison uses the first scripted formulation that passed, so it does not represent every possible writer setting. No accuracy or dialogue quality follows from these counts.

## Reproduction

Run `python3 -B tools/simulation/lookup41/repetition45.py` from wireVM-webmeet with the sibling sop-llm-dataset checkout. The [frequency ledgers](repetition45.json) keep `bySource` counts by spelling and repeated family, packet and input hashes and cohort totals. The earlier inputs are in `datasets/common/simulation/batches/lookup41`. The new receipt directories are under `datasets/common/simulation/batches/backward31/subscription`.
