# Can the model learn both choices?

This is a count of training labels. The original stories and the two final schedules have different sizes. Every cell gives uses of the same object followed by uses of a different object. For arrows either prior endpoint counts as a previous object. The number of available addresses includes typed objects published by earlier calls.

| Prior operation → slot | Call | Choices | Earlier choices | Original | Repeated | Expanded |
|---|---:|---:|---:|---:|---:|---:|
| tool.draw-arrow → tool.draw-arrow.from | 3 | 6 | 2 | 150 / 0 | 270 / 0 | 150 / 120 |
| tool.draw-arrow → tool.draw-arrow.from | 5 | 3 | 2 | 58 / 0 | 173 / 0 | 115 / 58 |
| tool.draw-arrow → tool.draw-arrow.from | 6 | 4 | 2 | 53 / 0 | 261 / 0 | 209 / 52 |
| tool.draw-arrow → tool.draw-arrow.from | 7 | 4 | 2 | 53 / 0 | 261 / 0 | 105 / 52 |
| tool.draw-arrow → tool.draw-arrow.from | 7 | 5 | 2 | 50 / 0 | 337 / 0 | 291 / 46 |
| tool.draw-arrow → tool.draw-arrow.from | 8 | 5 | 2 | 50 / 0 | 337 / 0 | 197 / 50 |
| tool.draw-arrow → tool.draw-arrow.from | 9 | 5 | 2 | 50 / 0 | 337 / 0 | 98 / 50 |
| tool.draw-arrow → tool.draw-arrow.to | 3 | 6 | 2 | 75 / 75 | 132 / 138 | 132 / 138 |
| tool.draw-arrow → tool.draw-arrow.to | 5 | 3 | 2 | 0 / 58 | 0 / 173 | 115 / 58 |
| tool.draw-arrow → tool.draw-arrow.to | 6 | 4 | 2 | 0 / 53 | 0 / 261 | 52 / 209 |
| tool.draw-arrow → tool.draw-arrow.to | 7 | 4 | 2 | 0 / 53 | 0 / 261 | 52 / 105 |
| tool.draw-arrow → tool.draw-arrow.to | 7 | 5 | 2 | 0 / 50 | 0 / 337 | 44 / 293 |
| tool.draw-arrow → tool.draw-arrow.to | 8 | 5 | 2 | 0 / 50 | 0 / 337 | 49 / 198 |
| tool.draw-arrow → tool.draw-arrow.to | 9 | 5 | 2 | 0 / 50 | 0 / 337 | 48 / 100 |
| tool.draw-rename → tool.draw-set.target | 2 | 12 | 1 | 0 / 74 | 0 / 145 | 71 / 74 |
| tool.draw-rename → tool.draw-set.target | 2 | 9 | 1 | 0 / 75 | 0 / 145 | 70 / 75 |
| tool.draw-scale → tool.draw-scale.target | 2 | 6 | 1 | 0 / 30 | 0 / 54 | 24 / 30 |
| tool.draw-set → tool.draw-scale.target | 2 | 6 | 1 | 149 / 0 | 297 / 0 | 149 / 148 |
| tool.draw-set → tool.draw-set.target | 2 | 12 | 1 | 0 / 112 | 0 / 315 | 112 / 203 |
| tool.draw-set → tool.draw-set.target | 2 | 5 | 1 | 29 / 0 | 58 / 0 | 29 / 29 |
| tool.draw-set → tool.draw-set.target | 2 | 7 | 1 | 25 / 0 | 50 / 0 | 25 / 25 |
| tool.draw-set → tool.draw-set.target | 2 | 9 | 1 | 103 / 36 | 103 / 63 | 103 / 63 |
| tool.draw-set → tool.draw-set.target | 3 | 12 | 1 | 112 / 0 | 315 / 0 | 112 / 91 |
| tool.draw-set → tool.draw-set.target | 3 | 9 | 1 | 36 / 0 | 63 / 0 | 36 / 27 |

## What is still missing

The new set covers the 22 missing directions in these 24 strata. Five drawing operations occur in the labels. Other reachable operations still have zero examples here. The policy can forget how to respond to a factual question, handle a new interview, request clarification, or edit more general diagrams. This check does not imply that a model can solve the tasks.

The 1,161 original requests have 4,575 decisions including STOP. The two augmented schedules have 2,488 requests each. The repeated control has 12,300 decisions, the expanded one 11,805. Shorter counterfactuals stop at the altered action. Earlier family histories stay together.

[Original totals](original.json) · [Repeated control](rehearsal.json) · [Expanded totals](scene.json) · [Extract the cross tables](../../../tools/simulation/coverage/table.py)
