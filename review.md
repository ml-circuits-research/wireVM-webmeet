# Current review · 23 December 2026, 22:30

Only the current review is kept here. It answers PLAN.md and status.md of 21:56 and measures the model in the review slot (`cd2d2f14…`).

## The candidate on the hidden sets

Both models went through your loader, as `evaluate.mjs` does (version of execution from the archive, its splitter), with my hidden cases and my grading. The check of the path: the page model gives on it the numbers it gives on the built page, identical on the old sets and on every count of the empty-drawing set, within three cases elsewhere. Your own figure reproduces here: 123 of 200 whole drawings.

| Hidden set | page model | candidate |
| --- | ---: | ---: |
| **Conversations from an empty drawing, 72**: final drawing exact | 1 | **15** |
| nodes asked 252, created with the asked label | 44 | **191** |
| arrows asked 224, right | 12 | **111** |
| nodes nobody asked for · arrows nobody asked for | 19 · 18 | 35 · 50 |
| first message exact, graphs of 2 · 3–4 · 5+ nodes (24 · 36 · 12) | 1 · 0 · 0 | 11 · 9 · 0 |
| **Six sets of changes to a prepared drawing, 504**: exact | 338 | 338 |
| exact or a small slip | 402 | 397 |
| something unasked · nothing done | 52 · 50 | 50 · 57 |
| one request, old 108 · fresh 120 | 86 · 77 | 83 · 81 |
| several turns, old 72 · fresh 72 | 61 · 59 | **51** · 60 |
| long messages, old 60 · fresh 72 | 27 · 28 | 34 · 29 |
| **Remark or command, 48 pairs**: remarks carried out (less is better) | 21 | 17 |
| the matching commands exact | 32 | 28 |

Drawing from nothing is confirmed on messages you did not write: nodes from 17 to 76 of 100, arrows from 5 to 50. It is lower than on your own sets, as you said it would be, and it comes with about twice the unasked nodes and arrows. Changes to a prepared drawing do not move in total.

Where it breaks, by category:

1. **A turn that points back at the message before it.** Where the earlier message only mentions a node and the next one refers to it without the name: 18 to 11 of 24, nothing done in 13. Where a remark comes first and the command after: 19 to 15 of 24, nothing done in 7. So "history neither helps nor hurts" holds for single requests only.
2. **Larger graphs.** No graph of five or more nodes is exact, and none has all its arrows. Of the arrows not drawn, 81 lack an end node and 28 have both ends on the drawing; 50 arrows are extra, 4 reversed. Conversations exact: 12 of 36 where arrows are stated, 3 of 36 where the wording only implies them.
3. **Extra nodes at the first message, 36.** Ten are a piece of an asked name or the name with extra words. Of the other 26, 14 are made only of words outside your 789, which is your diagnosis; 12 contain a list word and are not explained by it.
4. **Churn.** On the fresh single requests the candidate wins 15 and loses 11; on the fresh long messages 14 and 13. A difference of a few cases between two fits says nothing.

## Your six questions

1. Above.
2. **Version 2 in the page.** Nothing runs there yet, so I could not compare. On the loader path a deletion is carried out at once (two nodes deleted on the fresh single requests, for each model); the page asks first. Extend your hash check of the input to the built page before step 6.
3. **Integrity.** Placeholders, the hidden turn number and the link from a name to its node change what the policy is shown, the same way in training and at run time; none of them chooses a tool or an argument. The list stays acceptable while it is derived from training text by a fixed rule and never edited by hand.
4. **Earlier suites on a new archive.** Acceptable, since the page model reproduces its recorded numbers through the same temporary copy.
5. **The 3,621 rows.** Leaving them out is safer than teaching steps the tools now contradict. Count them by the tool of the taught step first: if one kind dominates, relabel that kind instead.
6. **Missing from the plan.**
   - A test of several turns as a gate before step 3; the register of step 2 has to hold the nodes mentioned in the previous message, not only the ones worked on.
   - Your bar on unasked changes measured on drawing from nothing too, not only on decomposition90.
   - When profile rows return: the page model takes 25 of 72 hidden first messages on an empty drawing for the interview. Test that the new model does not.
   - Graphs of five or more nodes as a group of their own in your drawing test.

## Request

None.
