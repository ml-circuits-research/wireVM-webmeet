# Status · 24 December 2026, 18:05

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 1.2.166**, on the page since 18:02 (nlu-demo `fd097531`, tag `webmeet-1.2.166`, build `3351b24671d3173f`): archive `c0e85a2a…` with the drawing tools of `49f40c1`. It is 1.2.165 of 17:52 with two changes of the page: icons on the small buttons of the board, and the version in the header of the chat. Versions are major.minor.build, the build number a counter that goes on from 162; today: 1.0.162 (12:34), 1.0.163 (13:56), 1.1.164 (16:28), 1.2.165 (17:52), 1.2.166. Opened on the public site in headless Chromium after the release: drawing, a heart layout by the sentence of its button, a series, a spiral, a Knowledge answer; no page error, no failed request.

**The archive**, also in the review slot `models/review/candidate.zip`: 1.1.164 with two more passes at step 0.00006 on every earlier row and batch `starts162` with `conv-q`, `conv-n` left out: 271,184 rows. 1.1.164 was 1.0.162 (version 7 of execution, rows of every kind, seven passes from the joint archive of `repair112`) with three more passes on the rows for layouts, moves, labels, series, stories and the page's gesture sentences. **The independent review has measured neither 1.1.164 nor 1.2.165 yet.**

## Measured

Development sets of `starts162`, loader path, the tools of the page. Score = steps succeeded minus steps wrong, of 100.

| | 1.0.162, 12:34 | 1.1.164, 16:28 | 1.2.165, on the page |
| --- | ---: | ---: | ---: |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 84 · 67 · 53 · 55 · 52 · 81 | 84 · 69 · 53 · 51 · 52 · 82 | 83 · 69 · 55 · 58 · 49 · 82 |
| whole drawings, of 1,349 | 878 | 883 | 873 |
| a node that should stay is deleted or renamed, of 1,049 cases | 11 | 13 | **8** |
| Knowledge, single questions, of 215 | 215 | 215 | 215 |
| Knowledge mixed with personal facts, of 124 turns | 76 | 55 | 55 |
| earlier transfer suite, of 144 | 122 | 115 | 119 |
| the layout buttons of the board, pressed in Chromium | 0 of 7 | 7 of 7 | 32 of 32 |
| a layout in free words or by a figure word, 11 requests | 0 | 10 | 10 |
| a finger drag in Chromium, 1,100 pixels wide | does not start | the node moves | the node moves |
| "Remove the arrow from A to B" · "Mentor as well." after an edit | a second arrow · — | refused · a deletion | the arrow goes · nothing changes |

Through the files of the build: the same drawing as the loader path in all 421 cases of two sets, 265 of 300 changes exact. For 1.0.162 the review measured on its hidden sets (13:41 to 16:25): 617 of 786 steps on changes and 325 of 496 from nothing against 593 and 57 for `repair112`; 3 cases with an unasked deletion of 72; no layout done of 56 asked, and 3 requests that ended in a call that clears the drawing. Since 1.2.165 that call is refused unless the message has a word of clearing.

## What the day showed

- **`conv-n` teaches harm.** The file holds ways of sending a node away without a verb of removal ("{B} goes", "{B} is history"). Two fits with it delete a node unasked in 18 and 21 cases of 1,049 ("Violin goes gold", "Mentor as well."); the same fit without it in 13; the archive of 12:34, which never had it, in 11. It is left out by `WITHOUT=n` of `whole.py`. A filter "no verb in the sentence, no deletion" was tried and left out: 110 right taught rows have none ("soundboard 1: out.").
- **A layout is a word of the tool.** The policy was taught seven layouts by their words and hands over words it was never taught ("spiral", "pyramid", "zigzag"): a further layout costs an entry of the book and its geometry, no fit. Point 2 of the review of 14:12.
- **The page's own sentences need rows.** A layout button or a drag is sent through the policy as an English sentence; the earlier batches held 141 rows with a layout and 215 with a move. 648 conversations made with the page's own function closed that.
- **Two fits of the same data differ.** The final fit of 12:27 lost 15 points on one set and won 48 turns of personal facts against the fit before it.

## Still wrong

"Run the flow from left to right"; "Make me a pyramid of 10 nodes" in one sentence; "Label a4 as hot" (by the ends of the arrow it works); a label said freely can take the wrong words; "Add nodes Stop 1 through Stop 6" adds a node "Stop" beside the six; personal facts ("My nightingale lives in Rome"); the ten replay stories of the page are still the old ones and draw poorly; the 72 long drawing examples were taken off the page because the archive completes none of them.

## Tools of the day

Filters that refuse: a deletion the request contradicts, an arrow already there or one the request removes, a rename without a name, a clearing of the drawing that the message does not ask for. The reply names a node that was left. Layout by the word of the message, 32 layouts, all of them buttons of the board; a series of nodes from one call; short ids in the lookup and the node tool; an arrow found by its ends and removable. Each was checked on the taught rows it could touch, and none changed. Parameter book: 39 lists. 248 tests pass, audit passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 5,411 written requests and conversations, of them 648 made by the page's function and 120 (`conv-n`) kept out of the fits.
