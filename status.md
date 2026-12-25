# Status · 25 December 2026, 01:35

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 2.1.169**, on the page since 24 December, 23:51 (nlu-demo `0572624b`, tag `webmeet-2.1.169`, build `a5b3ed56a6a15a82`, tools of `7b6efe1`). Versions are major.minor.build, the build number a counter that goes on from 162. The owner at 23:55: publish rarely, test locally; the next publication carries the work of the night together.

**The archive on the page:** `0f33617af388aacf…`, the archive of 2.1.168 as version 9 of execution.

**In the review slot, being staged locally as 2.2.170:** `models/review/candidate.zip` = `ee5c6c1137fe3ef9…`, version 10 of execution, 75 operations. The archive of 2.1.168 (`21dbbe3e…`) with three more passes at step 0.00006 (`starts162-whole-without`, without=n, seed 731) on the earlier rows (packs of version 7, `runs/allk2/old7`, 110 rows left out) and on batch `starts162` rebuilt for version 10 (`runs/v15/data`): 117,070 rows; 6,244 acknowledgements in 1,106 wordings; 2,384 rows that start from an interview that earlier messages left. 286,350 rows trained.

| Development, loader path, tools of `2494089` | 2.1.169, on the page | candidate |
| --- | ---: | ---: |
| the ten replay stories: nodes · arrows at the end | 127 · 118 | 125 · 123 |
| the same: messages with a profile call, of 110 · scores · refused · rename, deletion or clearing | 0 · 0 · 2 · 0 | 20 · 29 · 0 · 0 |
| the same with a question of the interview open at the start: nodes · arrows · profile messages · scores · questions asked · two questions in one reply | not run | 120 · 112 · 59 · 36 · 52 · 0 |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 86 · 68 · 55 · 52 · 51 · 83 | 86 · 71 · 55 · 51 · 50 · 81 |
| whole drawings, of 1,349 · a node that should stay gone or renamed, of 1,049 | 884 · 13 | 885 · 13 |
| sketches done, of 80 · unasked · switches of 9 · connections of everything of 20 | 44 · 9 · 6 · 12 | 48 · 8 · 6 · 13 |
| negations, 89 conversations: drawing exact · the excluded change made | 44 · 8 | 43 · 7 |
| Knowledge single, of 215 · mixed with personal facts, of 124 turns · transfer, of 144 | 215 · 79 · 120 | 215 · **124** · 123 |
| earlier suites: 300 edits · messages with unasked changes in the six decomposition sets, of 600 | 271 · 129 | 267 · 141 |

The six decomposition sets lose one to three cases of 100 each; in the one that moves most, 14 messages newly have an unasked drawing change and 7 no longer have one. "All except X" is still exact in none of 12 and the Auto-draw box by its name in 9 of 18: the new rows did not move them.

**Why two fits failed on the page, and what the third changes.** Both read well on every development set. The fit of 23:00 filled the profile and stopped drawing a story once a question of the interview was open. The fit of 00:12, cancelled after its first pass, drew 44 nodes in the ten replay stories for 127: after its first score the policy closed a question that was not there ("Missing argument for question"). The cause is the same: every taught row started from an empty interview, or from one fresh question, and on the page the interview goes on from message to message, so the policy met states it had never been shown. From `be2531f` a row records the profile calls of the earlier messages of its conversation and starts from the interview they leave (`withInterviewLog`); a told segment is drawn and scored in the same message (330 segments marked by Opus 5.5, `overlay/teller.jsonl`); with a question open it also closes it and asks the next; with none open no question is asked. `tools/simulation/starts162/stories.mjs` runs the ten replay stories on the loader path in under a minute and gives what the staged page gives; it is run before any other measure of a fit.

**In git since 2.1.169, not on the page:**

| What | Where |
| --- | --- |
| Version 10 of execution: an acknowledgement is worded anew at every reply (owner, 23:05). 182 plain wordings, 40 that leave room to go on, and the visitor's statement said back in the second person with a word before or after it ("Ah okay, you need a coffee first."); none comes twice in a conversation before all have come. The sketch with nothing to draw uses the same words for "Noted." With the archive of the page on 30 remarks: the same calls as before, and the policy stops after each reply. | `wireVMTools/misc/acknowledge.mjs`, `worlds/misc/editor/acknowledgements.json` of sop-llm-dataset, `41672ca` |
| Version 10 also: a shape or a size that would stand on a neighbour lays the drawing out again instead of being refused ("Turn Old Pell into a star."), where the nodes were not placed by hand. | `wireVMTools/diagram/scene.mjs`, `e624832` |
| A drag: the move that keeps the node clear of the others is written first; a gesture that the editor refused is answered with the editor's reason. | `wireVMTools/diagram/intent.mjs`, nlu-demo `stage.mjs` |
| A node that a part of a message looked up before its layout call, and names once, is not deleted by it; a part of the drawing arranged onto other nodes moves to the nearest free place (review of 00:30: a layout of two or three named nodes was done in none of eight hidden messages and deleted nodes in two). None of about 23,000 sampled taught rows is refused. | `parameters/index.mjs`, `scene.mjs`, `2494089` |
| 110 earlier rows that teach an arrow sign between two names as a rename ("MEN5689 → FOR6109") are left out of the fits: every other row draws an arrow. Owner, 25 December: resolve contradictions by logic. | `left-out.jsonl` of batch `starts162`, `whole.py` |

**Fitted at 23:00 and not published:** `runs/v13/fit9.zip` = `8b44d374410de513…` (the column "fit of 23:00" below): the archive of 2.1.168 with three more passes at step 0.00006 (`starts162-whole-without`, without=n, seed 731) on the earlier rows (packs of version 7, `runs/allk2/old7`) and on batch `starts162` rebuilt for version 8 with the three new files and the two overlays: 116,828 rows, 35,291 of them starting with a question of the interview open. **Why not:** on the staged page, in the ten replay stories, the profile is filled again (423 profile calls in 110 messages, observations in 8 stories of 10) but with a question open the story is no longer drawn: 2 to 9 nodes a story against 10 to 17, and 26 refused messages against 3, because a later message names a node that was never drawn. The development conversations did not show it (41 sketches of 80 with a question open). The earlier rows teach that a statement beside an open question is an answer and nothing more; 638 new rows did not outweigh them.

## What 2.1.169 carries, and what waits for the next fit

| For | What | Where |
| --- | --- | --- |
| **Waits for the next fit.** The profile that was not filled (owner, 20:40) | A third of the taught conversations start with a question of the interview open. A drawing request leaves it alone; a sentence in which the teller speaks of himself closes it, scores it and asks the next (189 segments marked by Opus 5.5). Where the policy takes an answer without a score, the profile tool adds up to two dimensions that its words support. | `build.mjs`, `overlay/interview.jsonl`, `profiling/sequence.mjs` |
| Three questions in one reply | The interview takes one turn a message: a later part of a message is shown the interview as it stood when the message began; a question closed again or asked again gets what the earlier part made. | `profiling/interview.mjs`, `sequence.mjs`, `circuit-policy.mjs` |
| Negations (review of 21:08) | A node that the message puts under a negation, an exception, "instead of" or "leave" is not given to a call that changes or deletes it; the refusal says why. Read from the syntax; the lists hold words of grammar. "All nodes" in a lookup gives every node less the ones left out. | `diagram/parameters/negation.mjs`, `references.mjs` |
| Layouts crowd the middle, lines over each other (owner, 20:40) | Version 9 of execution: a layout of the whole drawing chooses which node stands where, so that arrows cross and run over nodes as little as possible. On the page the frame is fitted on what is drawn, and a phone gives the board 48% of the height. | `diagram/scene.mjs`, nlu-demo `stage.mjs` |
| New rows | 130 conversations in pairs with and without a negation, 80 pairs about all nodes, 77 wordings of the Auto-draw box, written by Opus 5.5 and kept apart from every case set with `apart.py`. | batch `starts162`, `conv-2a`, `conv-2b`, `conv-2c` |

## Measured

Development sets, loader path, the tools of the commit named. Score = steps succeeded minus steps wrong, of 100.

| | 2.0.167 | 2.1.168, on the page | fit of 23:00 |
| --- | ---: | ---: | ---: |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 84 · 68 · 51 · 50 · 51 · 84 | 86 · 68 · 55 · 52 · 51 · 83 | 86 · 70 · 58 · 49 · 52 · 82 |
| whole drawings, of 1,349 | 880 | 883 | **901** |
| a node that should stay is gone or renamed, of 1,049 cases | 14 | 13 | 14 |
| Knowledge, single questions, of 215 · mixed with personal facts, of 124 turns | 215 · 55 | 215 · 79 | 215 · 76 |
| earlier suites: transfer of 144 · 300 edits · messages with unasked changes in the six decomposition sets, of 600 | 117 · — · — | 120 · 271 · 129 | 120 · 268 · 135 |
| sketches done, of 80 declared on 53 conversations no fit saw · unasked sketches | 48 · 7 | 44 · 9 | 41 · 5 |
| switches done, of 9 · connections of everything, of 20 | 6 · 2 | 6 · 12 | 6 · 13 |
| profile calls in the 121 messages of those conversations · on a drawing request | 0 | 0 | **50** · 1 |
| the same with a question open at the start: sketches · profile calls · on a drawing request | — | — | 41 · 51 · 0 |
| negations, 89 conversations: drawing exact · the excluded change made | — | 44 · 8, with the tools of the candidate | 44 · 8 (46 · 8 with a question open) |

The column of 2.1.168 for the earlier suites and for the negations was run today with the tools of the candidate, so those rows compare the two archives only. With the first form of the negation rule the excluded change was made in 11 of 89; without the rule it was not measured. The second pass of this fit gave 882 whole drawings and 15 nodes gone.

**What the fit did not move.** Negations are no better from the new rows: by kind, exact of cases: forbidden 7 of 8, beside an order 7 of 10, all but 0 of 12, "not that one" 6 of 7, instead 2 of 8, "but not" 2 of 8, only 6 of 6, no longer 1 of 6, change of mind 4 of 6, the box by words 9 of 18. The development conversations are worded far from the taught ones ("Red across the board, except vestibule."); what protects is the tool. Sketches fell from 44 to 41.

## Still wrong

"All except X" in unusual words; the Auto-draw box said by its name is understood in half of the wordings; a connection asked in unusual words; a story sentence beside a drawing order in one message is often left undrawn; a time said without a preposition becomes a node ("every morning"); "she" is taken for the subject drawn last; groups by a property ("the rest", "odd nodes"); personal facts (76 of 124); the replies of acknowledgement repeat (four wordings; owner, 23:05: 420 wordings written by Opus 5.5, and a reply that says back the visitor's sentence, are being built as a version of execution of their own); a node dragged onto another is refused with the words of a mismatch, and the two moves of a drag are checked one by one.

## Tools

Filters that refuse: a deletion the request contradicts, an arrow already there or one the request removes, a rename without a name, a clearing the message does not ask for, a change to a node under a negation. Layout by the word of the message, 32 layouts, the order of version 9; a series of nodes from one call; short ids; the three tools of version 8 (links, sketch, discussion). Parameter book: 56 lists. 281 tests pass, audit passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 6,250 written requests and conversations, of them 728 made by the page's function and 120 (`conv-n`) kept out of the fits; two overlays used from version 8 on: 127 story sentences taught as sketches, 189 segments about the teller taught as answers of the interview. Cases in nlu-demo: `starts162` (six sets), `appended8` (53 conversations), `negation8` (89), all development material.
