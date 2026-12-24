# Status · 24 December 2026, 16:35

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 1.1.164**, on the page since 16:28: batch name `starts162`, build `c913fe8c5c31543c` (nlu-demo `1ac0813f`, tag `webmeet-2026-12-24.2`): archive `2682b616…` with the drawing tools of `e602a5d`. It is the third build of the day; the owner tested the first two by hand (12:34, 13:56) and found that no layout request and no drag worked. Opened on the public site in headless Chromium after the release: a heart layout, a tree layout, "Make n2 red", a label on an arrow, "Create 6 nodes", a move and a Knowledge answer; no page error, no failed request.

**The archive**, also in the review slot `models/review/candidate.zip`: the archive of 12:34 (version 7 of execution, rows of every kind, seven passes from the joint archive of `repair112`) with three more passes at step 0.00008 on every earlier row and batch `starts162` without `conv-n` and with `conv-o`, `conv-p` and `gestures`: 266,894 rows. **The independent review has not measured it yet.**

## Measured

Development sets of `starts162`, loader path, both archives with the tools of the page. Score = steps succeeded minus steps wrong, of 100.

| | archive of 12:34 | on the page |
| --- | ---: | ---: |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 84 · 67 · 53 · 55 · 52 · 81 | 84 · 69 · 53 · 51 · 52 · 82 |
| whole drawings, of 1,349 | 878 | 883 |
| a node that should stay is deleted or renamed, of 1,049 cases | 11 | 13 |
| Knowledge, single questions, of 215 | 215 | 215 |
| Knowledge mixed with personal facts, of 124 turns | 76 | **55** |
| earlier transfer suite, of 144 | 122 | 115 |
| the layout buttons of the board, pressed in Chromium | 0 of 7 | 7 of 7 |
| a layout in free words or by a figure word, 11 requests | 0 | 10 |
| a finger drag in Chromium, 1,100 pixels wide | does not start | the node moves |
| "Label the arrow from A to B as …" | a node is renamed | the arrow gets the label |
| "Add nodes N1 to N4" · "Create 6 nodes" | two nodes · a node "6" | N1 to N4 · L1 to L6 |

Through the files of the build: the same drawing as the loader path in all 421 cases of two sets, 271 of 300 changes exact. For the archive of 12:34 the review measured on its hidden sets (13:41, 15:09): 617 of 786 steps on changes and 325 of 496 from nothing against 593 and 57 for `repair112`; 3 cases with an unasked deletion of 72 with the tools of 14:38.

## What the day showed

- **`conv-n` teaches harm.** The file holds ways of sending a node away without a verb of removal ("{B} goes", "{B} is history"). Two fits with it delete a node unasked in 18 and 21 cases of 1,049 ("Violin goes gold", "Mentor as well."); the same fit without it in 13; the archive of 12:34, which never had it, in 11. It is left out by `WITHOUT=n` of `whole.py`. A filter "no verb in the sentence, no deletion" was tried and left out: 110 right taught rows have none ("soundboard 1: out.").
- **A layout is a word of the tool.** The policy was taught seven layouts by their words and hands over words it was never taught ("spiral", "pyramid", "zigzag"): a further layout costs an entry of the book and its geometry, no fit. Point 2 of the review of 14:12.
- **The page's own sentences need rows.** A layout button or a drag is sent through the policy as an English sentence; the earlier batches held 141 rows with a layout and 215 with a move. 648 conversations made with the page's own function closed that.
- **Two fits of the same data differ.** The final fit of 12:27 lost 15 points on one set and won 48 turns of personal facts against the fit before it.

## Still wrong

"Run the flow from left to right"; "Make me a pyramid of 10 nodes" in one sentence; a label said freely ("the link between A and B should say …") can take the wrong words; "create 5 nodes with labels A1.. A5" makes the five and a node "labels"; "Mentor as well." after an edit can end in a deletion, which the page asks about first; personal facts ("My nightingale lives in Rome"); an arrow cannot be removed, only refused; the ten replay stories of the page still draw poorly from their first messages.

## Tools of the day

Filters that refuse (a deletion the request contradicts, an arrow already there or one the request removes, a rename without a name); the reply names a node that was left. Layout by the word of the message, 32 layouts; a series of nodes from one call; short ids in the lookup and the node tool; an arrow found by its ends. Each was checked on the taught rows it could touch, and none changed. Parameter book: 38 lists. 247 tests pass, audit passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 5,231 written requests and conversations, of them 648 made by the page's function and 120 (`conv-n`) kept out of the fits.
