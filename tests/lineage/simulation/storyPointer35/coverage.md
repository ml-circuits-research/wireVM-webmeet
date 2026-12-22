# Earlier-use coverage and limits of the additive score

These are counts on inspected **training** prefixes. The original admission and all its alternatives belong to the same 161 parent stories. A sibling changes the request and label after the same earlier exchange. The [whole-program study](../stories35/) handles admission and independent scoring. No result in this file measures overall model accuracy.

| Measured on labelled prefixes | [Original](original/pool.json) | [With siblings](pool.json) |
| --- | ---: | ---: |
| Requests | 1,161 | 2,488 |
| Requests with preceding turns | 1,000 | 1,717 |
| Object slots | 3,403 | 8,433 |
| Typed alternatives | 20,281 | 45,610 |
| Endpoint labels on newly created objects | 1,472 / 1,878 | 4,830 / 5,596 |
| Matched repeated single-object targets | 251 | 731 |
| Unmatched repeated single-object targets | 203 | 0 |
| Missing reuse or switch direction by role and position | [22 / 24](original/coverage.json) | [0 / 24](coverage.json) |

The [full allocation](schedules.json) uses every admitted object slot. The repeat control substitutes 731 whole earlier-address comparison groups using 681 distinct different-target groups. It retains 7,702 unique groups in 8,433 occurrences. Both arms use the same number of competitors in every operation and role and the same arrow endpoints. [Slot records](slots.jsonl), [situations](situations.jsonl), [class IDs](classes.json), [counts and verdicts](coverage.json), [conditional tables](coverage-tables.json.gz) and the [audit procedure](../../../../tools/simulation/storyPointer35/) make the assignments inspectable.

## Which preferences can the projection distinguish?

A previous argument is either present or absent in the original Linked score. For example, if the preceding arrow went from A to B, both A and B receive the same learned previous-use term. For a given request, operation, slot and pair of candidate addresses, the query and address literals are fixed. If the differences in previous and current use and the presence of an earlier call stay the same, the additive preference between the two addresses must stay the same. A reversal in the label within this group is a conflict for that term in isolation.

The [post-hoc recount](../../../../tools/simulation/storyPointer35/ambiguity.py) omits a candidate destination identical to the current source. The alternative signatures keep the original keys and add either previous argument positions, padded to the menu width, or cumulative uses per position. The latter can distinguish earlier calls beyond the immediate predecessor.

| Requests with at least one conflict | [Original, of 417](original/ambiguity.json) | [With siblings, of 1,147](ambiguity.json) |
| --- | ---: | ---: |
| Linked projection alone | 369 | 823 |
| With individual previous positions | 108 | 178 |
| With cumulative use counts | 0 | 0 |

The new signature yields one group per comparison in the augmented pool. This can make the result look favorable. Distinguishability is a necessary condition only. Shared coefficients may still be unable to learn the correct preference. The earlier figures refer to teacher-forced arguments and spell out no expected behavior on a new command.

## How much can the untouched neural policy resolve?

The original neural policy can assign different score margins at different steps. We examined the 961 conflicting groups of the augmented Linked signature, in the order of the [conflict ledger](ambiguity.json). The additive correction must satisfy the pairwise inequalities for every occurrence. Under the frozen Python training scores an empty admissible interval remains for 88 groups in 44 requests for [toolVSS sum](toolVSS.bounds.json) and 279 groups in 235 requests for [wireVSS copied](wireVSS.bounds.json). There were no equal bounds. These are numerical diagnostics under the original parent scores. The analysis places no bound on a different continuation, a richer representation or an alternative program reaching the same result.
