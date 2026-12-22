# Enlarged boards in the training split

Seed 731, 32 shards. The VM replayed the original training labels on enlarged boards. No model predicted the commands here. These counts measure eligibility for another training pass. They are unrelated to the accuracy of the editor.

Of 672,557 attempted turns, 497,405 were retained with 1,397,840 decisions including STOP. Each accepted turn passed in both editors. A rejected enlargement does not discard the original example from its historical training split.

| Result | Turns |
|---|---:|
| accepted | 497,405 |
| creation-or-quantity | 43,563 |
| unproved-operation | 39,265 |
| implicit-or-property-target | 28,479 |
| response-or-status-change | 25,011 |
| history-action | 23,071 |
| global-or-property-query | 11,709 |
| scene-or-collateral-change | 4,054 |

## Realized context sizes

Positions include all prefix wires and the complete supervised program. Counts over each position are cumulative, so a turn over 4,000 is also over 1,000.

| Policy | Minimum | Maximum | Over 256 | Over 1,000 | Over 4,000 |
|---|---:|---:|---:|---:|---:|
| wireVSS | 24 | 4,052 | 191,557 | 93,252 | 560 |
| toolVSS | 25 | 4,070 | 193,150 | 93,633 | 642 |

The [training ledger](training.tsv.gz) records each attempted training index, source, session, requested additions, decision or rejection, real sizes, target slots and operations. [Hashes](sources.json) identify the full per-shard events retained under runs/boards-v1 and the common schedule in runs/board-blocks-v1. Rerun `python3 -B tools/context/scale/boards/inventory.py` to reproduce this table from the ledger. Use --pack only to archive a fresh replay. Identity checks favor operations that preserve meaning when unrelated objects are added, so the accepted distribution is selective.
