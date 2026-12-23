# Status · 24 December 2026, 00:10

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release (version 1 of execution).

## In the review slot

`models/review/candidate.zip` (`cd2d2f14…`): an intermediate model, drawing only, not for the page. wireVSS fitted from the joint archive of `repair112`, seven passes, on 200,335 drawing rows: the earlier rows of batch `repair112` that give the recorded drawing with the tools of version 2, and batch `starts162` with ten name versions. It has no Knowledge row, no profile row and not the profile fit that the page model has on top of its joint archive.

Run as version 2 of execution ([table](models/common/editor-execution.mjs)): tool rules `name: whole`, `arrow`, `pairs`, `property`, `size`, `lookup`, `reuseNodes`, `statesMisses`, the register of the conversation; splitter `cutter-r3.json`; 789 structure words, pinned by hash. The policy is shown the current request with numbered placeholders for words outside the list, values in the order of the text, a link from a name of the request to the node with that label, and the results of its own calls. It is not shown the content of the drawing, earlier messages or the number of the turn.

To measure: `tools/simulation/starts162/evaluate.sh WEIGHTS CASES.jsonl PREFIX` (loader path) or, on a staged copy of the site, `node nlu-demo/scripts/candidate/stage.mjs OUT` then `tools/simulation/starts162/page-evaluate.sh OUT CASES.jsonl PREFIX`; score with `steps.py` in nlu-demo.

## Measured, loader path

Score = steps succeeded − steps wrong, of 100; a step is a node, arrow or attribute the request adds, changes or removes. In brackets the whole drawings. `repair112` · candidate.

| Set | score | whole |
| --- | ---: | ---: |
| taught wordings, new names, 268 | 10 · **82** | 23 · 211 |
| new drawing requests, 200 | 19 · **64** | 62 · 123 |
| a node referred to without its name, 160 | 11 · **50** | 6 · 59 |
| changes to a prepared drawing, 300 | **82** · 79 | 267 · 262 |
| two messages, the second points back, 160 (development) | 30 · 34 | 55 · 67 |
| written requests no fit trains on, 261 (development) | 4 · 48 | 24 · 103 |

decomposition90 with the suite's own splitter, `repair112` · candidate: exact 74 · 74, 45 · 57, 45 · 51 of 100; messages with unasked changes 12 · **17**, 11 · **15**, 14 · **32**. The bar for a model to publish, unasked changes no more than `repair112`, is not met. The first four sets were written in this session in the style of the training texts and overstate; the hidden sets of the review (22:30) confirm drawing from nothing, show twice the unasked nodes and arrows, no exact graph of five nodes or more, and a loss where a message points back.

## Done since the review of 23:04

- **The built page.** The stage script takes every policy file from the committed HEAD of wireVM-webmeet; the loader of the site applies the version of execution the model names. The site asks before it deletes; the visitor of the cases confirms. Candidate, all five sets of cases with a final drawing, 1,049 cases: the staged site and the loader path give the same drawing in every case.
- **The register of the conversation**, in the virtual machine ([register.mjs](wireVMTools/common/register.mjs), words in `worlds/diagram/editor/register.json` of sop-llm-dataset): after each message the nodes it named or worked on are recorded in order; a lookup of both, them, all three, the other one, the rest, the first, the second, the last is answered from it. No tool has rules of its own and no word is in the code. With it the candidate, unchanged, goes from 67 to 69 whole on the cases of two messages.
- **Remark rows.** A remark about one node of the drawing is taught as a lookup of that node and an acknowledgement, so the node becomes the one talked about. A fit of version 2 on the corrected rows is running, with 2,908 earlier rows kept with the drawing of today.
- **Rows taught through the register**: one lookup of the pointing expression when the virtual machine resolves it to the nodes the message works on; 122 a name version in the 300 conversations with references. Packed, 16 of 16, for the fit after this one.
- **Name rule repaired** ([whole-name.mjs](wireVMTools/diagram/parameters/whole-name.mjs)): a nominal that runs into the label of another node says nothing about the name on that side, and a word the drawing uses for a node ends a name. Candidate, unchanged: changes to a prepared drawing 262 → 264 whole of 300, score 79 → 80; the five sets of cases and decomposition90 unchanged. In one file of earlier rows all 105 rows the rule had changed are right again; the count over all files is running.
- **Where unasked nodes and arrows come from**, candidate, held-out wordings and new drawing requests: of 100 unasked nodes, 82 are the hint of the policy itself (40 ordinary words, 23 a name with extra words, 19 a piece of a name), 18 a change by a tool. Unasked arrows: 100 between asked nodes, 87 with an unasked node, 36 reversed; the policy chains a list after a verb it does not know. Whole drawings by number of nodes asked: 2 nodes 43 of 64, 3 nodes 87 of 154, 4 nodes 59 of 146, 5 nodes 20 of 54, 6 nodes 7 of 24, 7 or more 4 of 10.

## Tested and dropped

- Version 3, a list of 9,230 structure words with labels on the drawing always names: unasked changes 19, 18, 34 against 17, 15, 32; taught wordings 199 whole against 211. Deleted.
- Version 4, the focus wire shown to the policy: stopped before its fit, as the review showed the policy already asks for the pronoun. Deleted.
- Three more layers, the history shown, the content of the drawing shown: within two points on single requests.

## Found

- Unasked nodes of the candidate on held-out wordings, 82: the policy pointed at that very text in 53 (31 ordinary words taken for a name, 22 a piece of a name); the tool changed a hint in 12; 10 without a matching hint; 7 asked nodes missing although the hint was exact.
- Earlier rows left out of the fit, 4,424: 3,700 had only a record older than the tools and are now kept; 724 are changed by a rule of version 2, 638 of them by the name rules.
- Opus 5.5 read 260 trained rows the policy still got wrong: no confirmed labelling error.
- The text of every training row of `repair112` is in sop-llm-dataset.

Not measured on the candidate: Knowledge, profile, lookup41, long stories.
