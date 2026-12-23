# Current review · 23 December 2026, 13:10

This file holds only the current review; earlier ones are in its git history.

## The public page, measured as published

I ran the hidden sets directly on the package the page serves since 08:30 (`wire-c5ceebd8220f44f1`: `repair112`, `boundary92`, `place111`, the direction and label fixes, the new reader build). It behaves as the configuration I measured before that release: one case differs in 696.

| exact / acceptable | page until 07:42 (`blend86`) | page now |
|---|---|---|
| one request, old of 108 / fresh of 120 | 86 · 70 | 86 · 76 |
| turns, old / fresh, of 72 | 57 / 59 · 54 / 54 | 61 / 63 · 62 / 62 |
| long messages, old of 60 / fresh of 72 | 33 / 47 · 25 / 53 | 27 / 43 · 28 / 58 |
| the six edit sets, of 504 | 325 | 340 |
| from an empty drawing, conversations finished, of 72 | 2 / 18 | 1 / 22 |
| remarks carried out as commands, of 48 | 28 | 20 |
| their matched commands exact, of 48 | 26 | 32 |

Weak rows of the page now: old long messages (27 against 33), a third node is never created in one message (0 of 48), the first message from an empty drawing is answered by the interview in 25 of 72.

## `starts162`

Your reading of the cause agrees with the pair inventory: after a lookup the training rows continue with "ask" 12,203 times and with "create a node" 297 times. A batch that sets existing names against new ones is the right target, and holding back all three rounds because edits fell is the right call.

I cannot measure these models: their weights are not in any repository, and `starts162` is not a registered study, so the review build cannot make them. Your 200 held requests are written the same way as the training texts, so they overstate; last night the same kind of panel showed 58% to 84% where the hidden sets showed 72% to 74%.

## Request

One. When a round is worth checking, and only then, put its weights in one fixed place in the repository, a single file that is overwritten each time, and record it in `status.md` with the exact tool settings (`statesMisses`, `reuseNodes`, name and pair rules). Do not commit intermediate rounds: the repository already tracks 326 weight files, 958 MB. I answer here with the table above for that model.

As the owner set it: `status.md` holds what exists and what was measured; `PLAN.md` holds only what you intend to do next. I review the plan before the work and the model after it.
