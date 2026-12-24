# Status · 24 December 2026, 16:20

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page since 13:56:** wireVSS `starts162`, build `b4e5df75fbcdba33` (nlu-demo `997364da`, tag `webmeet-2026-12-24.1`): archive `d6169b05…` with the drawing tools of `a910e8b`. The first build of the day, `aded7f6abce5fe43`, went out at 12:34 at the owner's request, before the sealed table; the table followed at 13:41. Both builds were opened on the public site in headless Chromium: drawing and Knowledge answer, no page error.

**The archive:** version 7 of execution, rows of every kind with `conv-k` and `conv-m`, 253,806 rows, from the joint archive of `repair112`, seed 731, three passes at step 0.00015 and four at 0.00008. It is also in the review slot, `models/review/candidate.zip`.

## Measured

Development sets of `starts162`, loader path, tools of the page. Score = steps succeeded minus steps wrong, of 100.

| | `repair112`, page until 12:34 | on the page |
| --- | ---: | ---: |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 10 · 19 · 11 · 30 · 4 · 82 | 84 · 67 · 53 · 55 · 52 · 81 |
| whole drawings, of 1,349 | 436 | 878 |
| a node that should stay is deleted or renamed, of 1,049 cases | 42 | 11 |
| Knowledge, single questions, of 215 | 209 | 215 |
| Knowledge mixed with personal facts, of 124 turns | 108 | 76 |
| earlier transfer suite, of 144 | 97 | 122 |
| hidden sets of the review, 13:41: steps succeeded of 786 changes · of 496 from nothing | 593 · 57 | 617 · 325 |
| hidden sets: whole drawings of 504 · cases with a node deleted unasked · renamed unasked | 338 · 4 · 13 | 361 · 3 · 13 |

Of the steps the policy does, 83 of 100 are right on four sets, 94 on taught wordings and on changes. Acting only where the lowest probability of a part's decisions is 0.9 or more: 92 of 100, at half of the right steps.

**The final fit is not published.** The same with `conv-n`, the repaired request and without 1,121 pieces that aim at a node they neither name nor point at, seven passes: scores 81 · 67 · 54 · 40 · 49 · 85, whole 860, a node lost in 21 cases against 11, Knowledge with personal facts 124 of 124. Two fits that differ by 2 of 100 rows differ this much: part of every result is the fit.

## What the page cannot do, found after the release

Run in Chromium on the public build and on the build of 23 December.

| | 23 December | now |
| --- | --- | --- |
| "layout tree", "Arrange the nodes in a ring", "Show it as a tree" | no layout | no layout; the last renames a node "tree" |
| the layout buttons of the board (the page sends "Arrange all nodes in …" through the policy) | flow only | none |
| a drag (the page sends "Move X 120 pixels to the right and 40 pixels down") | first half | refused |
| "Label the arrow from A to B as …" | renames a node | refused rename |
| the ten replay stories: nodes · arrows · labelled arrows at the end, summed | 21 · 4 · 0 | 67 · 45 · 0 |
| stories with a node that no drawing line names ("thick fog", "him", "his mates") | 4 of 10 | 10 of 10 |

Cause in the rows: 141 of 271,112 taught rows hold a layout, all of one family and 24 for the whole drawing; 215 hold a move, shift or stretch; none labels an arrow; none of batch `starts162` holds any of these. An arrow without a label could not be looked up at all.

## The round of 15:00: what the model learned, and what it broke

The archive of the page went on for three passes at step 0.00008 with every earlier row and batch `starts162` with `conv-n`, `conv-o` and `gestures` (265,498 rows). Not published. Loader path, tools of `78e4860`.

| | on the page | round of 15:00 |
| --- | ---: | ---: |
| scores on the six sets | 84 · 67 · 53 · 55 · 52 · 81 | 84 · 67 · 52 · 51 · 50 · 80 |
| whole drawings, of 1,349 | 878 | 872 |
| a node that should stay is deleted or renamed, of 1,049 cases | 11 | **18** |
| the six layout buttons of the board, as the page words them | 0 of 6 | 6 of 6 |
| a layout in free words, 7 requests ("layout tree", "make it a hub and spoke") | 0 | 5 |
| a layout by a figure word no row teaches ("spiral", "pyramid", "zigzag", "hexagon", "heart" in four wordings) | 0 | 7 of 8 |
| "Label the arrow from A to B as …" | renames a node | the arrow gets the label |
| a drag in one direction · in two, worded as two sentences | refused | both done |
| a story sentence ("Last Sunday my wife took over the cooking …") | nodes | "I see." |

- **Point 2 of the review of 14:12 holds:** the policy hands over a layout word it was never taught, so a further layout costs an entry of the book and its geometry.
- **The harm is `conv-n`.** The 9 new cases with a node gone are deletions on "Violin goes gold", "Mentor as well.", "ditto Load Balancer". `conv-n` teaches sending a node away without a verb of removal ("{B} goes", "{B} is history"); both fits that hold it, this one and the final fit of 12:27, delete more (18 and 21 cases against 11). The fit now on the GPU leaves it out (`WITHOUT=n` of `whole.py`).
- The ten new replay stories on this model: every final layout but one is reached and several arrows are labelled; a first message "I'm Tomasz. I keep three beehives …" still becomes nodes or a profile question in most stories, and a label is put on a node in some.

## Tools since the first build

On the page (13:56): an arrow already there or one the request removes is refused; "it keeps crashing" is not "it stays"; no "I did nothing for X" after a question about X. All taught rows with an arrow or a deletion unchanged.

Not on the page yet, all in git with tests, each checked on the taught rows it could touch (none changed):
- **Layout by the word of the message**: the layout tool reads "circle", "stack", "left to right" in its book; of two layout words the one that ends a nominal; where the hint holds none, the one layout the request names.
- **25 figures** beside the seven presets: outlines, lines and fills, for 1 to 40 nodes without two boxes touching.
- **A series of nodes from one call**: "nodes A1 to A5", "Step 1 through Step 4"; "Create 10 nodes" gives L1 to L10, numbered on from the drawing; a number that differs from the series is asked about.
- **Short ids**: n3 for a node, a5 for an arrow, found by the lookup and by the node tool; the page writes them small and grey, with a button to hide them, and in the title of the properties panel (release script of nlu-demo).
- **An arrow found by its ends**; a label on an arrow counts for its ends in the note of the reply.
- **The page**: a finger drags a node on every width (it did so only below 760 pixels); a drag in two directions is two sentences.
- Parameter book: 38 lists.

## The round of 15:40, proposed for the page

`models/review/candidate.zip` (`2682b616…`): the archive of the page, three more passes at step 0.00008 on every earlier row and batch `starts162` without `conv-n` and with `conv-o`, `conv-p` and `gestures` (266,894 rows). Loader path, tools of `78e4860`.

| | on the page | proposed |
| --- | ---: | ---: |
| scores on the six sets | 84 · 67 · 53 · 55 · 52 · 81 | 84 · 69 · 53 · 51 · 52 · 82 |
| whole drawings, of 1,349 | 878 | 883 |
| a node that should stay is deleted or renamed, of 1,049 cases | 11 | 13 |
| Knowledge, single questions, of 215 | 215 | 215 |
| Knowledge mixed with personal facts, of 124 turns | 76 | **55** |
| earlier transfer suite, of 144 | 122 | 115 |
| layout buttons · layouts in free words and by figure words, of 11 | 0 · 0 | 6 of 6 · 10 |
| a label on an arrow, a move, a selection, as the page words them | refused | done |
| "Add nodes N1 to N4", "Create 6 nodes" | two nodes, a node "6" | the series, L1 to L6 |

- Without `conv-n` the unasked deletions fall from 18 to 13 cases. The 4 that the page does not have: "Mentor as well.", "Records as well please.", "ditto Load Balancer", and one after a right deletion. A filter "no verb in the sentence, no deletion" was tried and left out: 110 right taught rows have none ("soundboard 1: out.", "Out with Fern Street").
- Still wrong: "Run the flow from left to right"; "Make me a pyramid of 10 nodes" (a copy); a label said freely ("the link between A and B should say twice a day") takes the wrong words; "create 5 nodes with labels A1.. A5" makes the five and a node "labels".
- Personal facts lose again; the owner put drawing first on 24 December.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 5,231 written requests and conversations.
