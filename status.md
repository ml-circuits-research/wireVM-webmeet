# Status · 24 December 2026, 22:25

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 2.1.168**, on the page since 21:31 (nlu-demo `64d804ff`, tag `webmeet-2.1.168`, build `751675de8e5617b8`): archive `21dbbe3e…` with the drawing tools of `54d7068`. Versions are major.minor.build, the build number a counter that goes on from 162; today: 1.0.162 (12:34), 1.0.163 (13:56), 1.1.164 (16:28), 1.2.165 (17:52), 1.2.166 (18:02), 2.0.167 (20:08), 2.1.168.

**The archive**, also in the review slot `models/review/candidate.zip`: version 8 of execution, 75 operations. 2.0.167 with two more passes at step 0.00006 on the earlier rows (packs of version 7) and on batch `starts162` rebuilt for version 8 with `conv-j` and `conv-i`: 112,963 rows, `conv-n` left out. 2.0.167 was the archive of 1.2.165 with three passes at 0.0001.

**Broken on the page, found by the owner and by the review of 21:08:** the profile is not filled (no profile call in the 110 messages of the replay stories; 39 on the build of 12:34, 220 on the page of 23 December); with a question of the interview open a drawing request gets profile calls; the switch is not understood by the word of the box ("Turn auto-draw off." draws nodes); negations (27 of 72 hidden messages exact, the excluded thing done in 15); layouts crowd the middle. The suites of the profile were not run in the last rounds.

## In git since 21:35, not on the page yet

| What | Where | State |
| --- | --- | --- |
| A node that the message puts under a negation, an exception or "leave" is not given to a call that changes or deletes it; the refusal says why. Read from the syntax of the message; lists hold words of grammar only. | `wireVMTools/diagram/parameters/negation.mjs`, `8f8e98d`, `b47f365`, `5d30262` | None of about 26,000 sampled taught rows is refused. On 89 development conversations (below) with the archive of the page: the excluded change is made in 8, against 11 with the first form of the rule; without the rule: not measured yet. |
| "All nodes" in a lookup gives every node less the ones the message leaves out. | `parameters/references.mjs`, `b47f365` | Works in probes; the policy has no rows for it before the next fit (0 of 12 exact). |
| Rows with a question of the interview open, one name version of three. A drawing request leaves the question alone; a sentence in which the teller speaks of himself closes it, scores it and asks the next. | `tools/simulation/starts162/build.mjs`, `5d30262`, `ba3e4a2`; `overlay/interview.jsonl` of the batch, 189 segments marked by Opus 5.5, 176 of them with score 0 | In the data being built. |
| Where the policy takes an answer without scoring it, the profile tool still adds up to two dimensions that its words support. | `wireVMTools/profiling/sequence.mjs`, `ba3e4a2` | By the owner's decision of 11:00 to 11:45 that the tool picks dimensions by words. For the review to judge. |
| Written by Opus 5.5: 130 conversations in pairs with and without a negation, 80 pairs about all nodes with and without an exception, 77 wordings of the Auto-draw box. Each file passed `apart.py` against all case sets. | batch `starts162`, `conv-2a`, `conv-2b`, `conv-2c` | In the data being built. |
| 89 development conversations with a negation or the box said in words, written apart from the training files, and their measure; every measure can start with a question open (`QUESTION=1`). | nlu-demo `cases/context/negation8`, `tools/simulation/starts162/negated.mjs` | Exact drawing with the archive of the page: 44 of 89. By kind, exact of cases: forbidden 7 of 8, beside an order 7 of 10, all but 0 of 12, "not that one" 5 of 7, instead 2 of 8, "but not" 3 of 8, only 6 of 6, no longer 1 of 6, change of mind 4 of 6, the box 9 of 18. |

**Running:** the data of the next fit, `runs/v13/data`, version 8, the whole batch with the three new files and the two overlays. Then two passes from the archive of the page, all earlier suites with the ones of the profile, the same with a question open, and build 169.

## What version 8 adds

Three tools appended to the menu, so that no operation the policy knew is renumbered; an archive of version 7 widened with empty rows gave the same calls, replies and drawings on 41 messages.

| Tool | The policy gives | The tool decides |
| --- | --- | --- |
| `links` | the selection of nodes | the pairs, by the layout of the drawing or the one the request names; labels E1, E2 … |
| `sketch` | the subject of a sentence | nodes and labelled arrows from the clauses of that subject; the speaker as one node; the layout that fits; nothing while the switch is off |
| `discussion` | nothing but the revision | off for a word of stopping or a negation, else on |

The switch is kept by the virtual machine beside the register of the conversation; the policy does not see it. The page sends its two new buttons through the policy as sentences.

## Measured

Development sets of `starts162`, loader path, the tools of the page. Score = steps succeeded minus steps wrong, of 100.

| | 1.2.165 and 1.2.166 | 2.0.167 | 2.1.168, on the page |
| --- | ---: | ---: | ---: |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 83 · 69 · 55 · 58 · 49 · 82 | 84 · 68 · 51 · 50 · 51 · 84 | 86 · 68 · 55 · 52 · 51 · 83 |
| whole drawings, of 1,349 | 873 | 880 | 883 |
| a node that should stay is gone or renamed, of 1,049 cases | 8 | 14 | **13** |
| Knowledge, single questions, of 215 | 215 | 215 | 215 |
| Knowledge mixed with personal facts, of 124 turns | 55 | 55 | 79 |
| earlier transfer suite, of 144 | 119 | 117 | 120 |
| sketches done, of 80 declared on 53 conversations no fit saw | 0 | 48 | 44 |
| switches done, of 9 | 0 | 6 | 6 |
| connections of everything done, of 20 | 0 | 2 | 12 |
| sketches nobody declared · messages that ask for nothing left alone · a node gone | 0 · 7 of 7 · 0 | 7 · 7 of 7 · 0 | 9 · 7 of 7 · 0 |
| profile calls in the replay stories of the page | 39 of 98 messages (build of 12:34) | 0 of 110 | 0 of 110 |

The last four rows are measured by steps with `tools/simulation/starts162/appended.mjs` on `nlu-demo/benchmarks/webmeet/cases/context/appended8/dev.jsonl`, written by Opus 5.5 without sight of the training files. The count of sketches is strict: a sketch of "The buyer" for a declared "The buyer from Alba" is counted as ignored. The second pass of the fit gives 885 whole drawings, 13 nodes gone and 42 sketches.

Through the files of the build, in headless Chromium: the connect button draws six labelled arrows on a ring of six; the switch button and "Draw what I say." switch the drawing off and on; the ids, a finger drag and 9 of 9 sampled layout buttons work; the ten new replay stories run through 110 messages to 10 to 17 nodes and 8 to 14 arrows each, 4 messages with a refusal, none with a rename, a deletion or a clearing; no page error. Not run for this build: the comparison of the page with the loader path on the 421 cases of two sets.

## What the day showed

- **A menu can grow at its tail.** The archive, the packs of version 7 and the page keep working; the fit needs only rows for the new tools. The first fit learns the taught rows (1,476 of 1,500) and half of the unseen wordings.
- **The connection of everything is not learned from 120 conversations.** In plain words it works ("Connect them all.", "Link them up.", the button); in other words the policy arranges, acknowledges or draws a node. It needs more wordings.
- **Unasked loss of a node moves with every fit**: 11, 13, 8, 14 in the four archives of today, each time other cases. The seven new ones are three deletions and four renames; the page asks before it deletes, not before it renames.
- **`conv-n` teaches harm**, a layout is a word of the tool, the page's own sentences need rows: as written at 17:55.

## Still wrong

A connection asked in unusual words, or in one sentence with a number and a shape; a story sentence beside a drawing order in one message is often left undrawn; "Give me nine nodes." is answered with a count, though the tool reads the number word; two arrows with one verb from one subject are labelled "gave" and "gave 2"; a time said without a preposition becomes a node ("every morning"), which the reading gives as a thing acted on; "she" is taken for the subject drawn last; a rename nobody asked ("roundabout → east bypass", "Max hid the queen in his pocket"); "Run the flow from left to right"; personal facts.

## Tools of the day

Filters that refuse: a deletion the request contradicts, an arrow already there or one the request removes, a rename without a name, a clearing of the drawing that the message does not ask for. Layout by the word of the message, 32 layouts; a series of nodes from one call, the number in digits or as a word; short ids; an arrow found by its ends and removable; the three tools of version 8. The sketch reads clauses only and its lists hold words of grammar: pronouns, determiners, forms of "be", subordinators. Parameter book: 56 lists. 274 tests pass, audit passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 6,250 written requests and conversations, of them 728 made by the page's function and 120 (`conv-n`) kept out of the fits; two overlays used from version 8 on: 127 earlier story sentences taught as sketches, 189 segments about the teller taught as answers of the interview.
