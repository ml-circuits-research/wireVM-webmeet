# Status · 25 December 2026, 14:25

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

Owner, 10:45: better data in place of more rules. Batch `starts162` holds 11,581 written requests and conversations; 5,331 were written today by Opus 5.5 in eight rounds, each with the text given to the writer in `briefs/`. The last three answer the review of 12:55: `conv-8*` (283, a shape said in the plural, nodes meant together), `conv-9*` (458, a layout of all the nodes against a shape for every node, deletions, an arrow removed, messages that ask for nothing), `conv-10*` (227, questions about the drawing that get an answer, with two operations added to the written format, `describe` and `list`).

**Fits of the afternoon, tools of now, development material.**

| | `v18` pass 2, in the slot | `v21` pass 2 | `v22` pass 1 |
| --- | ---: | ---: | ---: |
| written files in the fit | to `conv-5*` | to `conv-7*` | to `conv-10*` |
| stories: nodes · arrows · a rename or deletion done | 133 · 129 · 0 | 132 · 132 · 0 | 140 · 136 · 1 |
| the same with a question open | 142 · 139 | 135 · 136 | 147 · 149 |
| whole drawings, of 1,049 | 622 | 640 | 620 |
| references · two messages · wordings no fit saw | 65 · 86 · 114 | 74 · 93 · 117 | 68 · 84 · 121 |
| a node that should stay is gone: all · by a deletion call | 14 · 9 | 16 · 14 | 22 · 17 |
| sketches done, of 80 · negations exact, of 89 | 55 · 50 | 53 · 50 | 60 · 53 |
| nodes given a shape said in the plural, of 30 | 15 | 15 | 25 |
| "all nodes", six requests on 10 nodes | 5 | 5 | 6 |
| 24 questions of my own: answered by a look at the drawing · changed the drawing | 19 · 1 | 19 · 1 | 21 · 1 |

**Not published yet, for two faults of deletion.** (1) `v22` deletes a node of a replay story at a told sentence, in both passes measured ("Now Pepper sleeps by the lamp again, on Finn's old scarf."). Suspected: `conv-9c`, deletions said softly; `conv-n`, the same kind, was left out on 24 December for the same effect. A fit of one pass without `conv-9c` is running to see (`gpu-8c18ba1e1878`). (2) "Mentor as well.", "ditto Load Balancer": a message that carries over the operation of the message before. Of such messages only the deletions passed the builder, from two written conversations, and the fits with both learned to delete there. The builder now keeps a deletion only where the message says it (`756d756`). All rows are being built again with the repairs of today, `runs/v23/data`; the final fit follows.

## Tools

Three builds this morning repaired the tools on the model of 2.2.170: the lookup of all of a kind keeps its description; a message that is only a question changes nothing; Auto-draw off holds for the node and arrow tools; a reply shows its time and each part of a message when it is ready; the policy runs with the cache of its earlier steps (the network 2.4 times faster on a long message); the interview no longer stops a story. Rules that refuse, added today: nine. Over the 1,569 messages of the six sets and the stories only three rules refuse anything with either archive: an arrow that is already there (38 to 40 messages), a name not written as a name (7 to 9), a node only mentioned in a statement (1 to 2). On the probes the new archive still needs the rule on a name that tells what someone did and the rule of Auto-draw off.

**Since 13:00, from the review of 12:55** (owner: few and compact rules, the generic parts in the virtual machine). The loop over a set of nodes is the machine's (`wireVMTools/common/sets.mjs`) and the drawing tool edits one member; rows built again are the same byte for byte. Two rules are gone that refused nothing on any measured set: the deletion after a layout and "a question changes nothing"; about 120 lines less. A plural shape read by a second node of a message is that shape. The word library `soplang-nlu/lib/words` stands alone, apart from the semantic-goal layer (owner, 14:16), and the machine holds a checked copy (`wireVMTools/common/words`, `node tools/words.mjs`); the drawing tool does not use it yet. `docs/index.html` and `docs/ro.html` describe the drawing demo and the target for sets of nodes with the state of each part. 311 tests pass, audit passes.

## Still wrong

References and the wordings no fit saw (43 of 100 whole drawings); layouts on the hidden set; an arrow turned round or a deletion tried in a story, once in 110 messages each; the Knowledge tool takes a told sentence for a personal fact; a time said without a preposition becomes a node; lists with bullet lines draw extra nodes.
