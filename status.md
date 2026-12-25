# Status · 25 December 2026, 13:19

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

**The hidden sets of the review, 12:55, this candidate against the tensors of the page** (five sets, 587 turns, loader path, tools of `71899f2`): "all … except X" 25 of 50 asked changes done (7); negations 45 of 72 exact (38), 67 of 112 asked changes (46); layouts 23 of 56 (18); changes to a drawing 164 of 204 steps right, 4 wrong, 26 unasked (169, 6, 29); asked deletions done 33 of 58 (39); nodes deleted unasked 6 in 5 cases (2 in 2); nodes that had to stay and are gone 11 in 10 cases (9 in 9). The row operation: 6 asked calls make 25 asked changes; 4 calls set a shape on every node where a layout was asked (21 changes); 2 deletions of a row, 12 nodes, are stopped by the rule on all of a kind.

## Data and cause

Owner, 10:45: better data in place of more rules; a mistake is first a sign of too little data. The measures agree: 99 of 100 trained rows right, 89 with other names, 58 unseen wordings; the learning curve of 24 December (a quarter, a half, all of the written wordings from the public weights: 920, 1,066, 1,272 of 3,000 unseen wordings right) gives about six points for each doubling.

Batch `starts162` holds 11,354 written requests and conversations; 5,104 were written today by Opus 5.5 in seven rounds, each with the text given to the writer in `briefs/`. The last three: `conv-7*` (572, the weak kinds of the reference set), `conv-8*` (283, a shape said in the plural and nodes meant together), `conv-9*` (458, for the review of 12:55: a layout of all the nodes against a shape for every node, deletions said without "delete" or "remove", two or three nodes deleted at once, an arrow removed with both nodes kept, conversations in which half of the messages ask for nothing).

**A shape in the plural was never taught** ("Turn all the nodes into circles."): the builder looked for the singular it was declared with and dropped the row, the tool knew the singular only, and in a row the first node used up the word. Repaired in `56c6769` and `81e288d`. All rows are being built again in one build, `runs/v22/data`, since 12:57.

**Fits.** `runs/v20` (adds `conv-6*`): stories 135·134, 138·129, 133·131 by pass, box 22, 22, 21 of 24, unseen wordings 1,775, 1,787, 1,798 of 3,000. `runs/v21` (`gpu-81dbf8dca3ce`, adds `conv-7*`, rows from before the repair) is in its second pass. Next: `runs/v22` on the rebuilt rows with `conv-8*` and `conv-9*`, then the best of `v18` pass 2, `v20`, `v21`, `v22` is measured whole once and published as 3.0.174.

## Tools

Three builds this morning repaired the tools on the model of 2.2.170: the lookup of all of a kind keeps its description; a message that is only a question changes nothing; Auto-draw off holds for the node and arrow tools; a reply shows its time and each part of a message when it is ready; the policy runs with the cache of its earlier steps (the network 2.4 times faster on a long message); the interview no longer stops a story. Rules that refuse, added today: nine. Over the 1,569 messages of the six sets and the stories only three rules refuse anything with either archive: an arrow that is already there (38 to 40 messages), a name not written as a name (7 to 9), a node only mentioned in a statement (1 to 2). On the probes the new archive still needs the rule on a name that tells what someone did and the rule of Auto-draw off.

Code of the tools: 12,300 written lines; in the drawing tool 2,460 for the editor and 2,230 for the rules that read the wording, 59 lists with 664 words, 27 places that refuse. 312 tests pass, audit passes.

**Taken from the review of 12:55** (owner, 13:00: few and compact rules, the generic parts in the virtual machine), in the order of `PLAN.md`: the loop over a set of nodes as a module of the machine, `wireVMTools/common/sets.mjs`, written and tested, not wired in yet; one licence for a deletion in place of five rules, with the visitor asked where it lacks; a registry of labelled sets in the state of the conversation; the grammar words out of the tool. For the last one soplang-nlu has a new module that leaves its readers alone, `lib/word-detail.mjs` (`84245b08`): the class of a grammar word, numbers, the base form of a verb, the singular of a noun, beside a circuit that stays as it is. `docs/index.html` and `docs/ro.html` have a section on the drawing demo: versions of execution, data, measures, publishing.

## Still wrong

References and the wordings no fit saw (43 of 100 whole drawings); layouts on the hidden set; an arrow turned round or a deletion tried in a story, once in 110 messages each; the Knowledge tool takes a told sentence for a personal fact; a time said without a preposition becomes a node; lists with bullet lines draw extra nodes.
