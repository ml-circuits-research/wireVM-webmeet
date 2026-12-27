# Status · 27 December 2026, 02:12

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 5.0.177**, since 26 December, 15:29 (nlu-demo tag `webmeet-5.0.177`, build `8398699361368378`, all 372 public files equal to the checked ones). wireVSS is `v38` (`e891027d37dd…`, also in `models/review/candidate.zip`): the mean of three passes over 608,149 rows from the mean of `v37` (job `gpu-64969b015811`, `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`), version 19 of execution, tools of `a8e33f6`, reader package `fff88f4e…` of soplang-nlu `86808dec`, splitter `cutter-r3.json`. toolVSS is `3a123829051c…`, fitted on the same rows. All four models have the same 74 tools; the external one answers again.

**`v40` is being fitted.** The owner left the choices, the fits and the publication of the night to this session (26 December, 23:34). Every model learns the same 905,390 packed rows, 845,157 of them trained and the rest kept out; the list of words is that of the same day (7,232).

| Model | What changes | State at 02:12 |
| --- | --- | --- |
| toolVSS | two layers of attention in place of the sum; wires in the owner's form; read in the order of their references | **done**, three passes (`gpu-ee40efa41013`, step 0.0003); pass 3 is taken, the mean of the passes is weaker on seven sets of ten |
| wireVSS | five layers as before; the same form and order of the wires; no table of words | first pass of three ends about 02:20 (`gpu-3f83c29e8ab1`, step 0.0002, from `v38`) |
| toolLLM | goes on from its second fit, one pass, version 20 of the tools | after wireVSS, some four hours |

The new toolVSS beside the two models of the page, tools of today, in percent unless said otherwise:

| | cases | wireVSS `v38` | toolVSS `v38` | **toolVSS `v40`** |
| --- | ---: | ---: | ---: | ---: |
| whole drawings right | 1,049 | 69.9 | 57.5 | **67.1** |
| a node lost | 1,049 | 0.5 | 0.5 | **0.6** |
| changes to a drawing right | 300 | 93.0 | 88.0 | **93.3** |
| rare operations right | 325 | 68.9 | 54.8 | **79.4** |
| ends of arrows not said by name | 272 | 62.9 | 52.2 | **61.8** |
| requests no tool can serve: said so | 40 | 45.0 | 60.0 | **77.5** |
| negations exact | 89 | 74.2 | 67.4 | **76.4** |
| a node that was to be left alone is changed | 89 | 5.6 | 15.7 | **10.1** |
| written messages kept out of the fits, right | 1,918 | 86.3 | 82.2 | **86.5** |
| questions of fact right | 202 | 88.6 | 89.6 | **91.6** |
| round 17, kept out, right | 457 | 56.5 | 49.0 | **60.6** |
| time per message without the syntax, one core | | 149 ms | 37 ms | **67 ms** |

- **Found by the ten stories, repaired on `main`, not on the page.** (1) "Rosie now rides the number 9 with Mr Bryce" deleted four nodes: "rides" passed for a form of "rid". (2) With the interview on, the policy was shown every question answered before; it closed one again without end and did not draw the sentence. It is shown the open question only. With a question open, the ten stories now give 152 nodes (wireVSS `v38`, 145 before) and 149 (toolVSS `v40`), and 16 and 20 questions in 110 messages.
- No model loses or renames a node in the ten stories. toolVSS `v40` still fails on "add a couple of nodes" (reads out the board) and "I need a dozen nodes" (only acknowledges).
- **The form of a wire** is TYPE + KEY ⊙ value for each key, one code for a repeated key and KEY ⊙ NUMBER of its appearances. The pair ADDRESS ⊙ session is out: it said nothing and took 43% of the vector of a wire with one link, 82% with four or more. On the small set (65,172 rows, 3,000 requests kept out) form and order together give 73.3 against 70.7 with two layers and 74.4 against 71.3 with five, one fit each ([the trials](tools/simulation/vsa-calls/README.md)).
- **Page and trainer score alike:** `exact.sh`, 177 taught steps of the first pass of toolVSS, the largest difference of a score 1.4e-5.
- **wireVSA is not fitted on all the rows.** A call as one vector gives 55 to 60 against 71 for pointing at wires; said in pieces, each cleaned in its own list, 68.
- **There is no sealed table of the review for these models.** Its session is not open tonight. The owner's agreement to publish is that of 23:34.

What went into the rows of `v40`:

- **Old rows.** Of 121,606 drawing rows left out of `v38` by their age, 106,273 agree with the tools of today, 7,240 were back already, and of the 8,093 others 7,982 have a right answer now (`old-repair.mjs`): 4,583 questions of number were right as they stood (the 62 new messages that read out the whole drawing for "how many" are changed instead), 1,936 have the act named by Codex, 1,040 the act on which wireVSS and toolLLM agree, 423 take one size step. 111 stay out. The lookup finds the node in all of them; no one wrote a node by hand.
- **Rows thrown away by a list.** `conv-n` and `conv-9c` (193 conversations) and 357 messages with a deletion had been left out whole; the builder now asks for each message what the tool itself asks before it deletes. `left-out.jsonl` keeps 111 entries.
- **Tools repaired from the rows they refused:** "Color Sorter 63 node" is no longer read as 63 nodes; "X should replace Y" and "X should be the new name for Y" rename; "deletion", "removal", "junk" are signs of a deletion; a negation is a sign only when it speaks of need or staying ("we don't need X"). 226 tests of the drawing pass.
- **Groups found wrongly by the tool**, though the policy pointed at the right words: "all nodes except the red or blue ones" spared the red ones only, "everything with no arrows" took all, "arrows not touching X" took those that touch it, "the nodes linked to X" one side of it. A condition is read now, or nothing is found (`458e7b1`). Found by turning a reading of all rules by Codex into 65 messages with their right calls; on some 13,500 taught rows the old and the new tools give the same drawings.
- **Round 23**, 48 calls to agy and Codex (`gpt-6.2-sol`), 80 conversations each: "what did you change", a node put at a point, a bent arrow, bars of a chart, loose quantities, undo said with a verb of deletion, lists of renames, nodes to be left alone, sizes by comparison: 3,504 conversations, 6,688 messages. Each writer's conversations were judged by the other one (`cross.py`): 10 named, 6 repaired, 3 left out; on 20 conversations spoiled on purpose among 80, both judges named the 20 and no other.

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
| a node gone, or asked for and not drawn (1) | 325 | 11 cases | **11 cases** |
| **3. Requests no tool can serve**: said so | 40 | 55 | **45** |
| **4. Written messages kept out of the fits**: right | 1,918 | 86 (1,651) | **86 (1,653)** |
| a node gone, or asked for and not drawn (1) | 1,918 | 18 cases | **21 cases** |
| **5. Round 17**, wordings the page fails on, kept out: right | 457 | 44 | **56** |
| a node gone, or asked for and not drawn (1) | 457 | 13 cases | **3 cases** |
| **6. Ends of arrows not said by name** | 272 | 61 | **63** |
| **7. Questions of fact** ("What do you know about Rome?") | 202 | 50 | **88** |

- (1) **Counted wrongly until 26 December, 21:30.** `messages.mjs` took a node that was asked for and never drawn for a destroyed one, so these rows, and the 58 and 50 below, are too high. The row of the 713 cases further down was counted again from the stored results: 22, 26, 7 and 6 became at most 4, 7, 1 and 1. The row "a node that should stay is gone" of set 1 comes from another script and was right.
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
| a node of the board gone that should stay, at most, in the rare operations, the ordinary ones beside them and the arrow ends | 713 | 4 cases | 7 cases | 1 case | **1 case** |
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
