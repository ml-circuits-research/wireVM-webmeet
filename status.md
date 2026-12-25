# Status · 25 December 2026, 12:10

Rewritten each time. Next steps, the owner's decisions and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

**Current release: wireVSS 2.2.173**, on the page since 25 December, 10:40 (nlu-demo `a75f1362`, tag `webmeet-2.2.173`, build `cf5821999fc88250`, tools of `df4a979`). Versions are major.minor.build, the build number a counter that goes on from 162. Three builds this morning on the model of 2.2.170: 2.2.171 at 08:40 (repairs of the tools, the time under the reply, the cache of the earlier steps), 2.2.172 at 09:12 (replies to edits as sentences, each part of a message shown when ready, an unasked rename refused), 2.2.173 (the interview no longer stops a story, a told sentence deletes nothing it only mentions, the name of the box is no node). The owner at 10:38: too much time goes into checks. From now on: after a change of the tools the taught rows and the stories, about four minutes; the whole set with the browser once before a publication; fewer publications.

**The archive on the page:** `90f479d1dfe1e505…`, version 11 of execution, the tensors of `ee5c6c11…` (2.2.170).

**In the review slot, proposed for 3.0.174:** `models/review/candidate.zip`, the second pass of `runs/v18` (see below; the third pass reads the same on the sets and draws two wrong nodes from the owner's long message, which the second sketches as told), version 13 of execution: a row of nodes as the target of an edit, the words of the box Auto-draw shown to the policy, replies as sentences. Two passes at step 0.00006 from `ee5c6c11` (`starts162-whole-three`, without=n, seed 731) on `runs/allk2/old7`, `runs/v18/data` and `runs/v18/data5`: 327,132 rows trained, built from 8,860 written requests and conversations. A major version: published only with the owner's word.

## Found on 2.2.170 this morning, and repaired in 2.2.171 and 2.2.172

| Found | By | Now |
| --- | --- | --- |
| "Remove every red node." deleted the first four nodes of a drawing, three of them grey: the lookup of all of a kind gave every node | a probe of mine | the lookup gives the nodes that the description fits (colour, shape, size); a description that fits nothing finds nothing |
| A question about the drawing set a shape on every node: 15 nodes changed by 30 questions on drawings of 5, 7 and 10 nodes | review of 03:45 | a message that is nothing but a question about how things are changes nothing: 0 nodes changed |
| Runs of deletions over every node after a request for a layout: 9 nodes in two hidden turns | review of 03:45 | all of a kind is deleted only where the message holds a word of removing |
| With the Auto-draw box unticked, 10 of 20 plain statements still drew ("Orders go to Shipping."), through the node and arrow tools | the owner, on the page | 0 of 20; the four clear requests of six that drew before draw as before; the owner's message of six sentences draws nothing |
| The time of a reply stood beside the question; nothing moved while a reply was made | the owner | under the reply; a counter runs where the reply will stand |
| 28 seconds for six sentences on an Android phone | the owner | see below; each part of the message is shown when it is ready |
| "node gather dust." as the reply to an edit | the owner | a sentence: "I added “Billing”.", "I made “Mila” gold." |
| "… Leo hugged Biscuit." renamed Biscuit to Leo, in 2 of 4 stories that end so | a check of mine on the staged page | a name that another node carries, or that is the subject of a clause acting on the node, is refused |

Checked for the tool changes: the 117,070 taught rows of `runs/v15/data` replay unchanged, none refused; the stories, the six sets, the appended and the negated measures of the archive give the numbers of the table below; 299 tests, audit.

## The fit on more data, with one call on a row of nodes (`runs/v18`; pass 2 is in the review slot)

Owner, 10:45: better data in place of more rules. From 10:50 to 11:36 Opus 5.5 wrote 3,840 conversations in 48 calls; 3,569 passed the checker and the comparison with the cases. With `conv-3a` to `conv-3d` the batch has 10,041 written requests and conversations, 3,791 of them written today; `conv-6*` (1,181) came after the rows of this fit were built and are in the fit `runs/v20`, under way since 12:05.

Loader path, development material, tools of today. Score = steps succeeded minus steps wrong, of 100.

Pass 2 on the same measures: stories 133 nodes and 129 arrows, none refused, no rename or deletion called; with a question open 142 and 139; sketches 55 and 58 of 80; negations exact 50, the excluded change made in 8; whole drawings 889 (220 · 137 · 65 · 86 · 114 · 267); a node lost 14; the box by its name 21 of 24; all of one look 8 of 8; all nodes on a drawing of 10 in 5 of 6.

| | on the page | `runs/v18` pass 3 |
| --- | ---: | ---: |
| "all nodes", six plain requests on a drawing of 10 nodes: every node changed | 0 of 6 | 5 of 6 |
| all the nodes of one look, 8 requests: exact | 2 | 8 |
| the box Auto-draw by its name, 24 wordings | 11 | 21 |
| a layout of the whole drawing, 48 wordings on 5, 7 and 10 nodes: arranged | 36 | 44 |
| the ten replay stories: nodes · arrows · refused · a rename or deletion called | 125 · 123 · 0 · 0 | 137 · 136 · 1 · 0 |
| the same with a question of the interview open: nodes · arrows | 129 · 124 | 142 · 145 |
| sketches done, of 80 · with a question open | 48 · 50 | 59 · 56 |
| negations, 89 conversations: drawing exact · the excluded change made | 43 · 7 | 50 · 6 |
| whole drawings, of 1,349 | 888 | 890 |
| of them: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 219 · 133 · 68 · 90 · 111 · 267 | 223 · 142 · 63 · 88 · 105 · 269 |
| scores of the same six | 86 · 71 · 56 · 51 · 50 · 81 | 86 · 74 · 53 · 51 · 47 · 78 |
| a node that should stay gone or renamed, of 1,049 | 12 | 15 |
| the fit's own test: other names · unseen wordings, of 3,000 | 2,211 · 1,623 | 2,657 · 1,788 |

The three nodes more that are lost are single wrong targets of a rename or a deletion, none through a row. References and the wordings no fit saw lose five and six whole drawings; the third round of data aims at them.

Rules of the tools that refused, over the 1,569 messages of the six sets and the stories: an arrow that is already there in 38 messages (40 with the archive of the page), a name not written as a name in 9 (7), a node only mentioned in a statement in 1 (2); no other rule fired with either archive. On the probes of the morning the new archive still needs the rule on a name that tells what someone did (1 of 4 stories, 2 before) and the rule of Auto-draw off (10 of 20 statements go to the node and arrow tools, as before).

## The fit of version 12, measured and not proposed

`runs/v17`: three passes at step 0.00006 from `ee5c6c11` on `runs/allk2/old7` and `runs/v17/data` (120,871 rows built for version 12, of them 3,971 from `conv-3a` to `conv-3d`; 289,067 rows trained). Against the archive on the page, same tools:

| | on the page | pass 1 | pass 3 |
| --- | ---: | ---: | ---: |
| the box by its name, 24 wordings of mine | 11 | 17 | 18 |
| a layout in a figure that is also a shape, of 12 · nodes reshaped | 9 · 10 | 11 · 0 | 10 · 5 |
| stories, a question open: nodes · arrows | 129 · 124 | 146 · 141 | 134 · 129 |
| stories, none open: nodes · arrows · a rename or deletion called | 125 · 123 · 0 | 129 · 122 · 0 | 125 · 115 · 1 |
| whole drawings, of 1,349 · new requests whole, of 200 | 887 · 133 | 878 · 123 | 891 · 136 |
| negations: the excluded change made, of 89 | 7 | 8 | 11 |

The words of the box shown as they are lift the switch from 11 to 17 or 18 of 24. No pass is ahead everywhere; the passes differ as two fits do. The words and the new rows go into the next fit.

## Where the time goes

The owner's message of six sentences (452 characters), on the working machine, loader path: reading the syntax 0.5 to 0.75 s; the network 1.09 s; tools and virtual machine 0.02 s. The message is cut in three parts of three steps each, and every step walked its part from the start: 1,432 positions. With the cache of the earlier steps the network takes 0.44 s, and every call and reply of the stories, the six sets, the appended and the negated measures is the same (12 result files, about 1,700 messages). By profile, without the cache: 37% of the time in the attention written in plain JavaScript, 25% in the WebAssembly kernels, 19% in vector arithmetic in JavaScript, under 5% outside the network. On the staged page in headless Chromium that message takes 0.85 s for 1.3 s (drawing on) and 0.8 to 0.95 s for 1.7 to 1.85 s (drawing off). A short order takes 0.04 s to read and 0.04 s to answer.

## Measured

Development material, loader path. Score = steps succeeded minus steps wrong, of 100. 2.2.171 is the archive of 2.2.170: its numbers are the same with the tools of this morning, in every call and drawing.

On the staged page of 2.2.171 in headless Chromium: the ten replay stories reach 129 nodes and 122 arrows, a profile score in 9 stories of 10, no message refused, no rename, deletion or clearing; with the box unticked, of 104 story messages only the order "Turn Biscuit into a diamond." draws; the counter and the time under the reply; a finger drag; no page error.

| | 2.1.169 | 2.2.170 and 2.2.171 (version 10) |
| --- | ---: | ---: |
| the ten replay stories: nodes · arrows at the end | 127 · 118 | 125 · 123 |
| the same: messages with a profile call, of 110 · scores · refused · rename, deletion or clearing | 0 · 0 · 2 · 0 | 20 · 29 · 0 · 0 |
| the same with a question of the interview open at the start: nodes · arrows · profile messages · scores · questions | not run | 120 · 112 · 59 · 36 · 52 |
| scores: taught wordings · new requests · references · two messages · wordings no fit saw · changes | 86 · 68 · 55 · 52 · 51 · 83 | 86 · 71 · 55 · 51 · 50 · 81 |
| whole drawings, of 1,349 · a node that should stay gone or renamed, of 1,049 | 884 · 13 | 885 · 13 |
| sketches done, of 80 · unasked · switches of 9 · connections of everything of 20 | 44 · 9 · 6 · 12 | 48 · 8 · 6 · 13 |
| negations, 89 conversations: drawing exact · the excluded change made | 44 · 8 | 43 · 7 |
| Knowledge single, of 215 · mixed with personal facts, of 124 turns · transfer, of 144 | 215 · 79 · 120 | 215 · **124** · 123 |

Probes of this morning, my own wordings, 2.2.170 with the repaired tools: whole-drawing layouts on 5, 7 and 10 nodes, 48 messages: 36 arranged, 3 set a shape on the nodes ("Give the whole drawing a triangle layout."), 3 draw unasked arrows through the connect tool ("Spread the nodes out evenly."); the box by its name, 12 wordings: 6 switch it, 4 draw a node named after the box, 2 look the name up.

The hidden sets of the review, 25 December, 03:45, for 2.2.170: negations exact 38 of 72 for 30; asked changes of negations done 46 of 112 for 35; "all except X" 7 of 50 for 1; unasked changes in 204 steps 34 for 19; runs of one call a node where nobody asked in 6 turns, 9 nodes deleted.

## Tools

Filters that refuse: a deletion the request contradicts, an arrow already there or one the request removes, a rename without a name, a clearing the message does not ask for, a change to a node under a negation or that a question asks about, a deletion of a node looked up to be arranged, a deletion beside a layout that nothing in the message leads to, a deletion of all of a kind without a word of removing, a node or an arrow from a statement while drawing from the discussion is off, a rename to the name of another node or to the subject of a clause that acts on the node, a deletion of a node that a told sentence only mentions, a node named after the box Auto-draw. Closing an interview question that an earlier message closed adds nothing and is no failure. A refusal in a tool's own words is said once in a reply. Parameter book: 56 lists and tables, 661 entries. 306 tests pass, audit passes.

**Rows in git.** Batch `repair112` of `sop-llm-dataset`: 183,762 rows and 19,711 converted ones. Batch `starts162`: 8,860 written requests and conversations with the text given to each writer of today in `briefs/`; `conv-n` (120) kept out of the fits; overlays `sketch.jsonl` and `teller.jsonl`; `left-out.jsonl`. Cases in nlu-demo: `starts162` (six sets), `appended8` (53 conversations), `negation8` (89), all development material.

Code of the tools: 12,300 written lines; in the drawing tool 2,460 for the editor and 2,230 for the rules that read the wording, which grew by 1,425 lines in three days. After the fit the rules of today that no longer fire are to be removed.

## Still wrong

"All nodes" changes five or six nodes at most; the box by its name in half of the wordings; a layout figure taken for a node shape; unasked arrows from the connect tool; a group by a property ("the rest", "odd nodes"); a time said without a preposition becomes a node; "she" is taken for the subject drawn last; lists with bullet lines draw extra nodes; the Knowledge tool takes a told sentence for a personal fact ("Watching him set type by hand taught me patience." gave "Your name is patience."); an error of a profile call reaches the reply as it is ("Missing argument for question").
