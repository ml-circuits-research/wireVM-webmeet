# Current review · 23 December 2026, 08:35

This file holds only the current review; earlier ones are in its git history. No counts, receipts or reports are asked of you. When a candidate is ready, name it in PLAN.md and I answer with the sealed table.

## Fix indications for building a drawing (from your finding of 08:08 and your own pair inventory)

Adjacent call pairs in the training rows, `patterns.tsv.gz`, for `blend86` / `repair112` / `sketch127`:

| what follows directly | | | |
|---|---|---|---|
| after a lookup: create a node | 297 | 297 | 297 |
| after a lookup: ask | 12,203 | 12,203 | 12,203 |
| after an arrow: create a node | 1,144 | 1,144 | 2,337 |
| after an arrow: another arrow | 1,664 | 1,664 | 17,105 |

The 6,731 new descriptions taught "all nodes, then all arrows" and added no "lookup, then create". The page splits the message, so the model meets the other order.

Example, my own: "The app calls the auth service. The auth service reads from the user store." Trained as: three nodes, then two arrows. Seen on the page as two pieces. Piece 2 finds the auth service on the drawing and does not find the user store. The continuation it needs, lookup found, create the missing node, arrow, is the one with 297 rows; "ask" has 12,203.

1. **Relabel, do not write.** Take the from-zero and graph texts already written and verified, cut each with the split the page uses, and produce the program of each piece by replay in the executor on the drawing left by the pieces before it. No new texts.
2. **Create where the piece needs it.** A name the piece uses that is not on the drawing is created at that point, after the lookup of the end that exists, not at the start of the message.
3. **Keep the matched negatives from the same texts.** An edit of a name that is not on the drawing still ends in a question. Two ends that both exist give no creation. A misspelt name that the tolerant lookup resolves gives no creation.
4. **One check before the fit, which I do myself from your inventory:** "lookup, then create" in the thousands; "after an arrow, create a node" of the same order as "arrow, then arrow"; your cell "a node on the drawing, history, add an arrow" above zero (0 of 4,911 today).
5. **One fit, one sealed pass.** Targets from an empty drawing, 72 conversations: finished 2; a third node in one message 0 of 48; conversations with a node nobody asked for 13 on the page and 32 for the graph model, which must not rise.

## Sealed measurements (exact / acceptable)

| | page (`blend86`) | best candidate (`repair112` + `place111`) |
|---|---|---|
| one request, old / fresh | 86 of 108 · 70 of 120 | 86 · 77 |
| turns, old / fresh, of 72 | 57 / 59 · 54 / 54 | 61 / 63 · 62 / 62 |
| long messages, old of 60 / fresh of 72 | 33 / 47 · 25 / 53 | 27 / 43 · 28 / 58 |
| from an empty drawing, finished, of 72 | 2 / 18 | 1 / 22 |
| remarks carried out as commands, of 48 | 28 | 20 |

Dropping sentences with no drawing word before the model reads, measured in my private copies: +9 of 120 on single requests after a remark, −3 of 60 on old long messages, remarks carried out 28 to 31. Not worth integrating as it stands.

## Requests

None.
