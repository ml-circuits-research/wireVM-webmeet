# Status · 26 December 2026, 14:41

Rewritten each time; earlier states are in git. Next steps, the owner's decisions and questions for the review: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**On the page: wireVSS 4.1.176**, since 26 December, 11:43 (nlu-demo tag `webmeet-4.1.176`, build `33be00b17bdc16bd`, archive `79d008e7f030…`, which is `v37`, version 18 of execution, tools of `9594750`).

**Proposed for checking: `v38`**, in `models/review/candidate.zip` (`e891027d37dd…`), to become 5.0.177: page built at 14:38 (`runs/page/release-177`, build `8398699361368378`), every browser check passed, **not published, it waits for the owner**. The mean of three passes over 608,149 rows from the mean of `v37`, 12:48 to 13:50 (job `gpu-64969b015811`, `starts162-whole-list`, step 0.00006, seed 731, `without=n:9c`). Version 19 of execution: one call may act on a set of nodes or arrows that a lookup found. Tools of `b36f453` or later on `main`. Reader package `fff88f4e…` of soplang-nlu `86808dec`, splitter `cutter-r3.json`, as on the page.

What is new in its rows: every written conversation was built again by the tools of one commit, five versions of the names each (earlier rows came from builds of different days and contradicted each other); round 17; 7,018 rows of questions of fact (batch `knowledge163`), which had been in no fit since the summer set. Of `old7`, 199,240 rows of version 7, only the conversations with calls of the profile or of the knowledge tool stay, 77,634 rows.

## Measured, in percent

`v38` was played with the tools of `5c00552` and again with those to be published (`b36f453`): the same figures on every set.

| | cases | 4.1.176 (`v37`, on the page) | **`v38`** |
| --- | ---: | ---: | ---: |
| **1. Development sets**, steps asked: done | ~4,360 steps | 84.2 | **85.2** |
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

A wrong name for a new node stands in 139 of the 465: 97 of the 185 names are words that name nothing to be drawn ("famous architect"), 34 hold a neighbour's word, 36 are cut or mixed, 11 are names of the board or of a copy, 7 run over a line break. Round 19 (`conv-z069` to `z099`, 2,620 messages) is ordered by these counts; round 20, being written, by the failures of set 2 and 3. All conversations are being built again under version 20 for `v39`.

## The four models have the same 74 tools

On `main`, not on the page yet: the external model (`models/apiLLM`) had an older menu of 94 tools; it now has the 74 of the local policies with new instructions. **In the chat of the published page every message to it ends with "Cannot access 'text' before initialization"**; the next build repairs it, held by `nlu-demo/tests/external-browser.mjs`.

What the old menu did better was several nodes at once. From **version 20** of execution (for the fit after `v38`) `draw-move`, `draw-shift`, `draw-place` and `draw-copy` take a found set and move it as one block. The data had 56 such requests against 4,951 for one node; round 18 adds 551 (`conv-z061` to `z068`).

The lookup now also finds "the reds", "both diamonds", "the ones that aren't orange", "all but the last three", "the two that Mill points to". On 750 older conversations no row was lost. The builder had read every board as grey, whatever look the writer gave it: 57 conversations, all of round 18.

**toolVSS** was fitted on the rows of `v38` (`gpu-47f292c3b0a7`, three passes, ended 14:35) and stands at `models/toolVSS/weights/starts162.zip` for the release. In percent, against its fit on the rows of `v37`, and wireVSS `v38`: whole drawings 57 (57, 70), changes 88 (88, 93), rare operations 55 (54, 69), questions of fact 90 (42, 88), round 17 49 (36, 56), impossible requests 60 (52, 45). Of 20,000 rows it was trained on it gets 71% right, wireVSS 96%. Whether it is too small (2.5 million numbers against 5.1) or held back by deciding from one sum of the request is put to the test: `compare3/size.md` on branch `compare-models`, three fits, running.

**FunctionGemma 270M** follows after them by itself: 607,513 rows converted, a timed trial, then one pass if it takes under three hours. It already runs in a trial page (292 MB, first words after 9 s, then about 2 s a call).

## Known wrong

- Requests about things that are not on the drawing: on an empty drawing 10 of 48 make nodes of their own words ("How many nodes are there?" draws "many nodes"), 12 of 48 on the page. Of 18,640 written conversations that open on an empty drawing, 75 held such a request. `absent.py` makes 11,243 from the written ones, for the next fit.
- Deletions that nothing in the message asks for: "Raincoat and friends: the nodes need to form a hexagon" deletes Raincoat, "Take Bird hide and make it a hexagon" deletes it. The page asks before it deletes.
- "Just Paper Drawers. Take Canvas Rolls away." deletes Paper Drawers. "scrap the last change" deletes a node instead of undoing.
- About 4,000 written messages have no rows: a follow-up without an object ("Red as well."), a node told by its relations, corrections. Deletions said softly stay out on purpose, and so do `conv-n` and `conv-9c`.
- One hidden case of the review resizes 10 nodes for one. Cause not found.
