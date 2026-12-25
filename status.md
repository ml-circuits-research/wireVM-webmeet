# Status · 25 December 2026, 02:05

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 2.2.170**, on the page since 25 December, 01:59 (nlu-demo `6b0471e1`, tag `webmeet-2.2.170`, build `67c3d44e930247cc`, tools of `b3c8153`). Versions are major.minor.build, the build number a counter that goes on from 162. The owner on 24 December, 23:55: publish rarely, test locally. This build carries the work of the night; the next publication waits for the owner or for a batch of verified work.

**The archive on the page and in the review slot:** `models/review/candidate.zip` = `ee5c6c1137fe3ef9…`, version 10 of execution, 75 operations. The archive of 2.1.168 (`21dbbe3e…`) with three more passes at step 0.00006 (`starts162-whole-without`, without=n, seed 731) on the earlier rows (packs of version 7, `runs/allk2/old7`, 110 rows left out) and on batch `starts162` built for version 10 (`runs/v15/data`): 117,070 rows; 6,244 acknowledgements in 1,106 wordings; 2,384 rows that start from an interview that earlier messages left. 286,350 rows trained.

## Measured

Development material, loader path, tools of `b3c8153`. Score = steps succeeded minus steps wrong, of 100.

| | 2.1.169 | 2.2.170, on the page |
| --- | ---: | ---: |
| the ten replay stories: nodes · arrows at the end | 127 · 118 | 125 · 123 |
| the same: messages with a profile call, of 110 · scores · refused · rename, deletion or clearing | 0 · 0 · 2 · 0 | 20 · 29 · 0 · 0 |
| the same with a question of the interview open at the start: nodes · arrows · profile messages · scores · questions · two questions in one reply | not run | 120 · 112 · 59 · 36 · 52 · 0 |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 86 · 68 · 55 · 52 · 51 · 83 | 86 · 71 · 55 · 51 · 50 · 81 |
| whole drawings, of 1,349 · a node that should stay gone or renamed, of 1,049 | 884 · 13 | 885 · 13 |
| sketches done, of 80 · unasked · switches of 9 · connections of everything of 20 | 44 · 9 · 6 · 12 | 48 · 8 · 6 · 13 |
| negations, 89 conversations: drawing exact · the excluded change made | 44 · 8 | 43 · 7 |
| Knowledge single, of 215 · mixed with personal facts, of 124 turns · transfer, of 144 | 215 · 79 · 120 | 215 · **124** · 123 |
| earlier suites: 300 edits · messages with unasked changes in the six decomposition sets, of 600 | 271 · 129 | 267 · 141 |

On the staged page in headless Chromium, with the terms of the release: the ten replay stories reach 129 nodes and 122 arrows, a profile score in 9 stories of 10 (76 scores), no message refused, no rename, deletion or clearing; the Profile tab shows 8 of 54 dimensions after a story of six messages; the Auto-draw box, a finger drag at 390 and 900 pixels, a ring and a tree on a phone; no page error. The public page answered a conversation of thirteen messages at 02:00.

The hidden sets of the review, 25 December, 00:30, for 2.1.169: the excluded change of a negation made in 6 of 72 messages for 15; "all except X" done in 1 of 50; a layout of a few named nodes done in none of 8, with nodes deleted in 2.

## What the night showed

- **A training row must start where the page stands.** Two fits read well on every development set and failed on the page: one filled the profile and stopped drawing a story, the other drew 44 nodes in the replay stories for 127. Every row had started from an empty interview or from one fresh question; on the page the interview goes on. A row now records the profile calls of the earlier messages of its conversation and starts from the interview they leave (`withInterviewLog`).
- **The replay stories come first.** `tools/simulation/starts162/stories.mjs` runs them on the loader path in under a minute and gives what the staged page gives. No other measure showed the two failures.
- **The new rows did not move negations**, "all except X" (exact in none of 12) or the Auto-draw box by its name (9 of 18): the development conversations are worded far from the taught ones. What protects is the tool.
- **"All nodes" is one call a node, and stops at five or six.** Six plain requests ("Make all nodes blue.") on drawings of 3, 4, 5, 6, 8 and 10 nodes with 2.2.170: every node changed in 5, 4, 1, 1, 0 and 0 of the six; never more than six nodes. The longest taught runs are six. More rows will not lift it; one operation on the whole result of a lookup would, and it changes what a tool of the model does (a major version, for the owner to decide).
- **A degenerate drawing invites harm**: with every example of the page in one drawing of 92 nodes, a request for a layout was answered with a deletion. The page asks before it deletes; the tool now refuses that deletion.

## Tools

Filters that refuse: a deletion the request contradicts, an arrow already there or one the request removes, a rename without a name, a clearing the message does not ask for, a change to a node under a negation, a deletion of a node looked up to be arranged, a deletion beside a layout that nothing in the message leads to. Version 9: the order of the nodes in a layout. Version 10: an acknowledgement worded anew at every reply; a shape that would stand on its neighbour, or a part of the drawing arranged onto other nodes, is laid out or moved instead of refused. The interview takes one turn a message. Parameter book: 56 lists, 608 entries (the review of 00:30 asks that it stop growing); the book of acknowledgements holds wordings, not rules. 292 tests pass, audit passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 6,250 written requests and conversations, of them 728 made by the page's function and 120 (`conv-n`) kept out of the fits; overlays `sketch.jsonl` (127 story sentences taught as sketches) and `teller.jsonl` (330 segments about the teller, 140 with a dimension of the profile); `left-out.jsonl`, 110 earlier rows that teach an arrow sign as a rename. Cases in nlu-demo: `starts162` (six sets), `appended8` (53 conversations), `negation8` (89), all development material.

## Still wrong

"All except X" and the Auto-draw box by its name in unusual words; a connection asked in unusual words; a group by a property ("the rest", "odd nodes"); a time said without a preposition becomes a node ("every morning"); "she" is taken for the subject drawn last; a sentence said back keeps a capital on its first noun ("So, Arrows go from …"); lists with bullet lines draw extra nodes (review of 00:30: 53 for 41); the six earlier decomposition sets lost one to three cases of 100 each.
