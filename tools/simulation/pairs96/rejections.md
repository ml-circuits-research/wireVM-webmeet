# Rejected contrasts96 training alternatives

Claude Opus supplied 7,000 visitor messages. Forced replay rejected 50 edits
and 7 remarks. The [collection](../../../tests/lineage/simulation/pairs96/collection.json)
still contains 6,943 accepted turns. No learned policy was evaluated.

| First blocker | Edits | Remarks | Cells losing their last complete pair |
| --- | ---: | ---: | ---: |
| Replay selected a longer query | 10 | 0 | 10 |
| Ordinal phrase unavailable as one value | 20 | 0 | 19 |
| Existing label split across syntax elements | 5 | 0 | 5 |
| Existing label embedded in a longer source unit | 3 | 0 | 3 |
| New name split across syntax elements | 3 | 0 | 3 |
| Focus alias failed the assigned wording check | 5 | 0 | 5 |
| Required detail absent from remark | 0 | 3 | 3 |
| No visitor reading returned | 4 | 4 | 8 |
| Total | 50 | 7 | 56 |

Of the 3,488 assigned cells, 49 lost their edit and 7 lost their remark.
The only rejected alternative in a cell with another complete pair was
`colour/outline/right/-/linked/ellipsis`. Losses by action were arrow 16,
scale 15, rename 14, size 4, background 3, shape 2, colour 1 and node 1.

**Ten exact retries are justified.** In “Shrink the selected node one step”
the offline replay picked “the selected node one”. Its longest-match choice
caused five missing and five ambiguous lookups. In all ten, the original
assigned query is already offered, identifies exactly the intended focus
without guessing and has a verified transaction in the design. Prefer the
exact assigned literal in a separate training replay and recheck the entire
transaction, reply and STOP before using any result.

**Five conditional retries** use existing focus terms “its”, “selection” or
“selected”. Each resolves to the intended focus in isolation. These messages
failed before reading, so using them requires a separately declared alias
criterion and successful replay. Three remarks omit an actual detail
required of the contrast. Keep those out of paired training.

**Representation limits.** In 31 cases the spelling is present. The current
projection offers no complete pointer. SOP gives the ordinal a clause role
in 20 cases (19 modifiers, one verb). Eight labels cross syntax elements,
including three rename destinations. Three old labels occur inside longer
units such as “instead of Silence”. The other eight reader failures have no
SOP evidence to diagnose further. Keep all 39 blocked on this representation.

Run `python3 -B tools/simulation/pairs96/rejected.py` from `wireVM-webmeet`.
Add `--summary` for totals. The read-only audit joins frozen writer receipts,
plans, replay packets and coverage under
`sop-llm-dataset/datasets/common/simulation/batches/contrasts96/replay/`
and its recorded sources. It checks existing SOP offers and lookup outcomes.
It writes no repairs and cannot establish that a full retry would pass.
