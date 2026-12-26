# Status · 26 December 2026, 18:36

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 5.0.177**, since 26 December, 15:29 (nlu-demo tag `webmeet-5.0.177`, build `8398699361368378`, all 372 public files equal to the checked ones). wireVSS is `v38` (`e891027d37dd…`, also in `models/review/candidate.zip`): the mean of three passes over 608,149 rows from the mean of `v37` (job `gpu-64969b015811`, `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`), version 19 of execution, tools of `a8e33f6`, reader package `fff88f4e…` of soplang-nlu `86808dec`, splitter `cutter-r3.json`. toolVSS is `3a123829051c…`, fitted on the same rows. All four models have the same 74 tools; the external one answers again.

**No model is proposed now.** The rows of the next fit, `v39`, were built under version 20 by 16:30 (`4398ddc`: 599,227 rows, and 23,447 about things that are not on the drawing). Beside them: rounds 20 and 21 (29,603 rows; 30 boards without a list of arrows had stopped the checker and are repaired), 7,240 told sentences put back, and round 22 (2,487 rows), amounts that come off a node, written because `v38` deletes the node at "take a step off it". The first packs, 17:45, held 121,606 old rows that had to stay out: the filter cut the id out of the text and never found it when a space followed the colon. The number of rows printed by the trial showed it; the fit was stopped within seconds, `repack.sh` reads the id properly and stops when a list leaves nothing out. That exclusion was itself wrong for most of them (owner, 18:27): judged one by one (`old-rows.mjs`, reasons in `tests/lineage/simulation/starts162/v39-old-rows-left-out.tsv.gz`), 106,273 agree with the tools of today and go back in, 8,093 do not, 7,240 were back already. On 932 of the good ones `v37`, trained with them, is right on 895 and `v38`, without them, on 874. The packing runs from 18:35, the fit follows; and 62 rows of right deletions that the new rule had refused ("get X out of there") are back. On `main`, not on the page: one rule for deletions in place of three (`removal.mjs`); on the sets it changes nothing asked and saves one node of 12. An earlier trial, 18:08, ran out of its share of the card; the vectors now stay in the machine's memory (`whole.py`).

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
- **None of these sets asks for a number of nodes without names**, and 5.0.177 fails on it: "add 7 new random nodes" draws two nodes named "7 new random nodes" and "random nodes". On `main`, not on the page, the node tool now reads number, colour, shape, size and kind from the group of words the policy points at (`parameters/quantity.mjs`): with the same model that request gives seven nodes. The sets are no proof of real use; the kinds of request that they miss are listed in the plan, and each model is to be read on them case by case.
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

## The three models, one script, 18:17

`tools/simulation/compare3/measure.sh`, tools of `e4077c8`, version 19, every call in the real tools, no second try for any of them. In percent.

| | cases | wireVSS `v38` | toolVSS `v38` | toolLLM, first fit | **toolLLM, second fit** |
| --- | ---: | ---: | ---: | ---: | ---: |
| whole drawings right | 1,049 | 70 | 57 | 74 | **76** |
| changes to a drawing right | 300 | 93 | 88 | **96** | 95 |
| negations exact | 89 | 74 | 67 | **88** | 87 |
| rare operations right | 325 | 69 | 55 | 86 | **88** |
| requests no tool can serve: said so | 40 | 45 | 60 | 95 | **100** |
| ends of arrows not said by name | 272 | 63 | 52 | 73 | **83** |
| questions of fact | 202 | 88 | 90 | 97 | **98** |
| round 17, kept out | 457 | 56 | 49 | 75 | **78** |
| a node destroyed, in the rare operations, the ordinary ones beside them and the arrow ends | 713 | 22 cases | 26 cases | 7 cases | **6 cases** |
| size | | 5.0 MB | 2.4 MB | 292 MB | 292 MB |
| time a message, browser on this machine | | 0.4 s | not timed today | 1.5 to 5.3 s | the same size |

- **toolLLM** is FunctionGemma 270M (`runs/compare/gemma-v38q`), a language model that knew English before it saw our data; one pass over 151,899 rows (44 minutes), against three passes over 608,149 for wireVSS. It is shown the names on the drawing and the text of the message; wireVSS is shown neither, but the syntax.
- Of the 771 messages of the rare, impossible and arrow-end sets it alone is right on 150, wireVSS alone on 42. Read case by case: it wins on wordings ("the last change has to be withdrawn"), and loses where it writes a name that is not offered as a choice, 122 of 11,351 decisions; the part then ends with nothing done.
- wireVSS wins on the wordings nearest to the taught ones (87 against 79 on `taught-phrasings`).
- The second fit went on from these weights over 303,743 rows it had not seen (`gpu-cbbdbfbf509d`, 16:41 to 18:06, `runs/compare/gemma-v38h`). It gains most where an end of an arrow is described and not named (225 of 272, before 198). The names written that are not offered stay: 141 of 11,335 decisions. More rows do not cure that.
- toolVSS is held back by how it reads, not by its size: of the rows they were taught, a sum as today learned 78%, a sum with almost twice the numbers 79%, and one block that can go back to any word 92% ([size.md](tools/simulation/compare3/size.md)).

## Known wrong

- Requests about things that are not on the drawing: on an empty drawing 10 of 48 make nodes of their own words ("How many nodes are there?" draws "many nodes"), 12 of 48 on the page. Of 18,640 written conversations that open on an empty drawing, 75 held such a request. `absent.py` makes 11,243 from the written ones, for the next fit.
- Deletions that nothing in the message asks for: "Raincoat and friends: the nodes need to form a hexagon" deletes Raincoat, "Take Bird hide and make it a hexagon" deletes it. The page asks before it deletes.
- "Just Paper Drawers. Take Canvas Rolls away." deletes Paper Drawers. "scrap the last change" deletes a node instead of undoing.
- About 4,000 written messages have no rows: a follow-up without an object ("Red as well."), a node told by its relations, corrections. Deletions said softly stay out on purpose, and so do `conv-n` and `conv-9c`.
- One hidden case of the review resizes 10 nodes for one. Cause not found.
