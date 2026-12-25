# Status · 25 December 2026, 12:31

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 2.2.173**, on the page since 25 December, 10:40 (nlu-demo `a75f1362`, tag `webmeet-2.2.173`, build `cf5821999fc88250`, tools of `df4a979`). Versions are major.minor.build, the build number a counter that goes on from 162. Its archive is `90f479d1dfe1e505…`, version 11 of execution: the tensors of 2.2.170 (`ee5c6c11…`).

**In the review slot, proposed for 3.0.174 and waiting for the owner's word:** `models/review/candidate.zip` = `1bf6e2f0f085954a…`, the second pass of `runs/v18`, version 13 of execution. Two passes at step 0.00006 from `ee5c6c11` (`starts162-whole-three`, without=n, seed 731) on `runs/allk2/old7`, `runs/v18/data` and `runs/v18/data5`: 327,132 rows trained, built from 8,860 written requests and conversations. Staged and checked in headless Chromium as build `1048d9182fbfb6e2` (`runs/page/release-d6`).

## What version 13 is

- **A row of nodes as the target of an edit** (`wireVMTools/diagram/selection-menu.mjs`): a lookup of all of a kind gives, beside its outcome, the row of what it found; a change of look, of size or a deletion takes the row. One call for all the nodes in place of one call a node, which stopped at five or six.
- **The words of the box Auto-draw shown to the policy** (`visible-words-12.json`, 44 words more).
- **The reply to an edit as a sentence** (version 11, already on the page).

## Measured

Development material. Loader path unless said; tools of today. Score = steps succeeded minus steps wrong, of 100.

| | on the page | `runs/v18` pass 2 | pass 3 |
| --- | ---: | ---: | ---: |
| "all nodes", six plain requests on a drawing of 10 nodes: every node changed | 0 of 6 | 5 of 6 | 5 of 6 |
| all the nodes of one look, 8 requests: exact | 2 | 8 | 8 |
| the box Auto-draw by its name, 24 wordings | 11 | 21 | 21 |
| a layout of the whole drawing, 48 wordings on 5, 7 and 10 nodes: arranged | 36 | not run | 44 |
| the ten replay stories: nodes · arrows · refused · a rename or deletion called | 125 · 123 · 0 · 0 | 133 · 129 · 0 · 0 | 137 · 136 · 1 · 0 |
| the same with a question of the interview open: nodes · arrows | 129 · 124 | 142 · 139 | 142 · 145 |
| the same on the staged page: nodes · arrows · changes nobody asked for | 129 · 123 · 0 | 136 · 131 · an arrow turned round once | 134 · 130 · none |
| sketches done, of 80 · with a question open | 48 · 50 | 55 · 58 | 59 · 56 |
| negations, 89 conversations: drawing exact · the excluded change made | 43 · 7 | 50 · 8 | 50 · 6 |
| whole drawings, of 1,349 | 888 | 889 | 890 |
| taught wordings · new requests · references · two messages · wordings no fit saw · changes | 219 · 133 · 68 · 90 · 111 · 267 | 220 · 137 · 65 · 86 · 114 · 267 | 223 · 142 · 63 · 88 · 105 · 269 |
| scores of the same six | 86 · 71 · 56 · 51 · 50 · 81 | 85 · 71 · 53 · 51 · 48 · 78 | 86 · 74 · 53 · 51 · 47 · 78 |
| a node that should stay gone or renamed, of 1,049 | 12 | 14 | 15 |
| the fit's own test: other names · unseen wordings, of 3,000 | 2,211 · 1,623 | 2,617 · 1,773 | 2,657 · 1,788 |

The owner's message of six sentences about swimming: the archive of the page and pass 3 make nodes "gather dust" and "swimming easy"; passes 1 and 2 sketch it as told (Medals gather Dust, Me teach Adults, Me volunteer at Leisure center). Pass 2 is proposed for that.

The hidden sets of the review are from 03:45, for 2.2.170: changes to a drawing 168 of 204 steps right, 6 wrong, 34 unasked; "all except X" 7 of 50; layouts 18 of 56; negations exact 38 of 72; 18 nodes lost in 11 of 587 turns.

## Data and cause

Owner, 10:45: better data in place of more rules; a mistake is first a sign of too little data. The measures agree: 99 of 100 trained rows right, 89 with other names, 58 unseen wordings; the learning curve of 24 December (a quarter, a half, all of the written wordings from the public weights: 920, 1,066, 1,272 of 3,000 unseen wordings right) gives about six points for each doubling.

From 10:50 to 11:36 Opus 5.5 wrote 3,840 conversations in 48 calls; 3,569 passed `check.mjs` and `apart.py`. Batch `starts162` has 10,041 written requests and conversations, 3,791 of them written today, with the text given to each call in `briefs/`. `conv-6*` (1,181, the kinds with most failures) are in the fit `runs/v20` (`gpu-c7032251d51a`, the same settings with a fourth folder `runs/v18/data6`), under way since 12:05.

## Tools

Three builds this morning repaired the tools on the model of 2.2.170: the lookup of all of a kind keeps its description; a message that is only a question changes nothing; Auto-draw off holds for the node and arrow tools; a reply shows its time and each part of a message when it is ready; the policy runs with the cache of its earlier steps (the network 2.4 times faster on a long message); the interview no longer stops a story. Rules that refuse, added today: nine. Over the 1,569 messages of the six sets and the stories only three rules refuse anything with either archive: an arrow that is already there (38 to 40 messages), a name not written as a name (7 to 9), a node only mentioned in a statement (1 to 2). On the probes the new archive still needs the rule on a name that tells what someone did and the rule of Auto-draw off.

Code of the tools: 12,300 written lines; in the drawing tool 2,460 for the editor and 2,230 for the rules that read the wording, 56 lists with 661 words. 307 tests pass, audit passes.

## Still wrong

References and the wordings no fit saw (43 of 100 whole drawings); layouts on the hidden set; an arrow turned round or a deletion tried in a story, once in 110 messages each; the Knowledge tool takes a told sentence for a personal fact; a time said without a preposition becomes a node; lists with bullet lines draw extra nodes.
