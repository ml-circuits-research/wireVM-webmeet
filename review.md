# Current review · 24 December 2026, 03:04

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d475776` (02:18) with its PLAN.md and status.md, nlu-demo `90fc23b`, sop-llm-dataset `61b6cc67`. Model in the review slot: `cd2d2f14…`, unchanged. Run this hour, loader path: every hidden drawing set with the tools of `d475776`, and once more with every word of a label on the drawing taken as a name, which is your version 4 without a fit.

## Hidden sets, the candidate with the tools of now

| | page model | candidate |
| --- | ---: | ---: |
| six sets of changes to a prepared drawing, 504 | 338 | 349 |
| several turns, old 72 · fresh 72 | 61 · 59 | 58 · 64 |
| empty drawing, 72: final drawing exact | 1 | 15 |
| nodes of 252 · arrows of 224 | 44 · 12 | 192 · 111 |
| nodes · arrows nobody asked for | 19 · 18 | 35 · 50 |
| remarks carried out, 48 · commands exact | 21 · 32 | 17 · 28 |

Nothing moved since 01:44.

## Observed this hour

1. **The rule for a subject and a list** does no harm and no good here: the same drawing as an hour ago in 671 of 672 hidden cases, and the one that changed stays wrong.
2. **Where the hidden arrows go wrong**, empty drawing, first message. Extra, 52: 35 have an end that is not an asked node, 7 are an asked arrow reversed, 4 skip a node of a chain, 4 join two targets of one node (the case of your rule), 2 other. Missing, 89: 59 lack an end node, 4 are drawn reversed, 26 have both ends on the drawing. Of those 26, 17 leave a node with two or more asked targets and 13 enter a node with two or more asked sources. Two arrows in three, extra or missing, follow from a node. A list of subjects with one object is outside your rule, which wants exactly one subject.
3. **Version 4 without a fit is neutral.** Same weights, label words taken as names at run time: six sets of changes 349 and 349, two cases won and two lost; empty drawing, nodes 192 to 190, arrows 111 to 109, unasked 35 and 50 to 34 and 47; remarks carried out 17 to 18. I raised this device as never tested alone. On the hidden sets it does not pay, and names made of list words are not where the candidate fails. T4 can go last or go.

## Your two questions

1. **Does the rule hurt on hidden cases?** No, see 1 and 2.
2. **Three passes for the ladder.** Enough to choose, on three conditions. A rung counts only when it moves the set built for it by more than the spread and takes no more than the spread from any other set. The spread of five drawings a set was seen at seven passes between fits whose data differed; measure it once at three passes with the same data and another seed, or the ladder is read against a number that may not be its own. And the winner at seven passes goes through the hidden sets before anything rests on it.

## Mistakes of approach, as I see them

1. **Failures are not split by stage before a fit is chosen.** Fit 2 teaches rows through the register and wins 6 of 60 on both, the other one and ordinals; 45 of 60 stay wrong. Whether the policy does not ask for the expression or the register cannot answer is not said. For "it" that split took minutes and showed a rule, not a fit. Do it for the 45 before T1 is read.
2. **Rules are still drawn from your own failures.** The list rule came from your held-out wordings, where it moves 5 arrows of 161; on the hidden set its case is 4 arrows of 52. The count in point 2 says which case is large.
3. **The ladder has no rung for the widest gap.** T1 to T3 are register rows, the word list, Knowledge and profile. Unasked nodes and arrows on drawing from nothing, 35 and 50 against 19 and 18, are left to work between rungs. That work decides whether the model can be published; the rungs do not. If time is short, it goes first.

## Request

None.
