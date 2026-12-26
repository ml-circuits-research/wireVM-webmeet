# Status · 26 December 2026, 15:41

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 5.0.177**, since 26 December, 15:29 (nlu-demo tag `webmeet-5.0.177`, build `8398699361368378`, all 372 public files equal to the checked ones). wireVSS is `v38` (`e891027d37dd…`, also in `models/review/candidate.zip`): the mean of three passes over 608,149 rows from the mean of `v37` (job `gpu-64969b015811`, `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`), version 19 of execution, tools of `a8e33f6`, reader package `fff88f4e…` of soplang-nlu `86808dec`, splitter `cutter-r3.json`. toolVSS is `3a123829051c…`, fitted on the same rows. All four models have the same 74 tools; the external one answers again.

**No model is proposed now.** The rows of the next fit, `v39`, are being built under version 20.

What is new in its rows: every written conversation was built again by the tools of one commit, five versions of the names each (earlier rows came from builds of different days and contradicted each other); round 17; 7,018 rows of questions of fact (batch `knowledge163`), which had been in no fit since the summer set. Of `old7`, 199,240 rows of version 7, only the conversations with calls of the profile or of the knowledge tool stay, 77,634 rows.

## Measured, in percent

`v38` was played with the tools of `5c00552` and again with those to be published (`b36f453`): the same figures on every set.

| | cases | 4.1.176 (`v37`) | **5.0.177 (`v38`)** |
| --- | ---: | ---: | ---: |
| **1. Development sets**, steps: done | 4,351 steps | 84.2 | **85.2** |
| steps ignored / done wrong | | 6.4 / 9.4 | **6.4 / 8.4** |
| whole drawings right | 1,049 | 69 (729) | **70 (733)** |
| changes to a drawing right | 300 | 92 | **93** |
| a node that should stay is gone | 1,049 | 7 cases | **5 cases** |
| negations exact | 89 | 71 | **74** |
| **2. Rare operations**: message right | 325 | 72 (235) | **69 (224)** |
| a node destroyed | 325 | 11 cases | **11 cases** |
| **3. Requests no tool can serve**: said so | 40 | 55 | **45** |
| **4. Written messages kept out of the fits**: right | 1,918 | 86 (1,651) | **86 (1,653)** |
| a node destroyed | 1,918 | 18 cases | **21 cases** |
| **5. Round 17**, wordings the page fails on, kept out: right | 457 | 44 | **56** |
| a node destroyed | 457 | 13 cases | **3 cases** |
| **6. Ends of arrows not said by name** | 272 | 61 | **63** |
| **7. Questions of fact** ("What do you know about Rome?") | 202 | 50 | **88** |

- All sets together, 4,768 cases with the 116 that stand beside set 2: 3,547 right for `v37` (74%), 3,683 for `v38` (77%); a node destroyed in 58 and 50.
- Set 2 and the 116 beside it lost 27 messages and gained 15; swaps (26 to 22 of 33) and small moves (29 to 26) lost most. Pass 3 alone has 226 there and 3,697 in all, within what two passes differ by; it renames or deletes once in the ten stories of the page, the mean never does, so the mean is proposed.
- **None of these sets asks for a number of nodes without names**, and 5.0.177 fails on it: "add 7 new random nodes" draws two nodes named "7 new random nodes" and "random nodes". The sets are no proof of real use; the kinds of request that they miss are listed in the plan, and each model is to be read on them case by case.
- The steps of set 1 are done, ignored and wrong ones added up; a thing drawn unasked counts as a wrong step, so the sum differs from model to model (4,331 to 4,438 so far) over the same 1,349 cases. "About 4,600", in this table until 08:47, was a wrong estimate of mine, never a count.
- Set 1 is development material, read many times. Sets 2 and 3 were written by Opus and used to compare candidates. Sets 4 and 5 are a twelfth of the written conversations, never trained on, by the same writers as the training data, so easier than real use. Their failures were read.

## Why it still fails, by counting

Of 2,375 kept-out messages `v38` gets 465 wrong.

| the message has | right |
| --- | ---: |
| no arrow | 87% of 1,617 |
| one arrow | 78% of 417 |
| two | 70% of 171 |
| three or four | 40% of 77 |
| five or more | 21% of 93 |
| the ends told by source, target, head, receiver | 53% of 64 |

A wrong name for a new node stands in 139 of the 465: 97 of the 185 names are words that name nothing to be drawn ("famous architect"), 34 hold a neighbour's word, 36 are cut or mixed, 11 are names of the board or of a copy, 7 run over a line break. Round 19 (`conv-z069` to `z099`, 2,620 messages) is ordered by these counts; round 20 (`conv-z100` to `z128`, 3,014 messages) by the failures of set 2 and 3. All conversations are being built again under version 20 for `v39`.

## Version 20, and the other models

From **version 20** of execution (for the fit after `v38`) `draw-move`, `draw-shift`, `draw-place` and `draw-copy` take a found set and move it as one block. The data had 56 such requests against 4,951 for one node; round 18 adds 551 (`conv-z061` to `z068`).

The lookup now also finds "the reds", "both diamonds", "the ones that aren't orange", "all but the last three", "the two that Mill points to". On 750 older conversations no row was lost. The builder had read every board as grey, whatever look the writer gave it: 57 conversations, all of round 18.

**toolVSS**, in percent, wireVSS `v38` in brackets: whole drawings 57 (70), changes 88 (93), rare operations 55 (69), questions of fact 90 (88), round 17 49 (56), impossible requests 60 (45). Of 20,000 rows it was trained on it gets 71% right, wireVSS 96%. The cause is how it reads, not its size: of the rows they were taught, a sum as today learned 78%, a sum with almost twice the numbers 79%, and one block that can go back to any word, with fewer numbers than the large sum, 92% ([size.md](tools/simulation/compare3/size.md)).

**FunctionGemma 270M** is being fitted on a quarter of the rows, since a whole pass would take 3 h 33 min (`gpu-16adfd1e0aa0`, from 15:34). As planned: 607,513 rows converted, a timed trial, then one pass if it takes under three hours. It already runs in a trial page (292 MB, first words after 9 s, then about 2 s a call).

## Known wrong

- Requests about things that are not on the drawing: on an empty drawing 10 of 48 make nodes of their own words ("How many nodes are there?" draws "many nodes"), 12 of 48 on the page. Of 18,640 written conversations that open on an empty drawing, 75 held such a request. `absent.py` makes 11,243 from the written ones, for the next fit.
- Deletions that nothing in the message asks for: "Raincoat and friends: the nodes need to form a hexagon" deletes Raincoat, "Take Bird hide and make it a hexagon" deletes it. The page asks before it deletes.
- "Just Paper Drawers. Take Canvas Rolls away." deletes Paper Drawers. "scrap the last change" deletes a node instead of undoing.
- About 4,000 written messages have no rows: a follow-up without an object ("Red as well."), a node told by its relations, corrections. Deletions said softly stay out on purpose, and so do `conv-n` and `conv-9c`.
- One hidden case of the review resizes 10 nodes for one. Cause not found.
