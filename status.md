# Status · 24 December 2026, 00:55

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the morning release (version 1 of execution).

## In the review slot

`models/review/candidate.zip` (`cd2d2f14…`), unchanged: an intermediate model, drawing only, not for the page. Fitted from the joint archive of `repair112`, seven passes, on 200,335 drawing rows; no Knowledge row, no profile row, no profile fit. Run as version 2 of execution ([table](models/common/editor-execution.mjs)).

To measure: `tools/simulation/starts162/evaluate.sh WEIGHTS CASES.jsonl|edits PREFIX` on the loader path. On the built page: `node nlu-demo/scripts/candidate/stage.mjs OUT`, then `tools/simulation/starts162/page-evaluate.sh OUT CASES.jsonl|edits PREFIX` and `node tools/simulation/starts162/page-decomposition.mjs OUT controls|independent|dependent FILE`. Scores: `steps.py` in nlu-demo.

## Measured

Score = steps succeeded − steps wrong, of 100; a step is a node, arrow or attribute the request adds, changes or removes. In brackets the whole drawings. `repair112` · candidate, the candidate with the tools of this commit.

| Set | score | whole |
| --- | ---: | ---: |
| taught wordings, new names, 268 | 10 · **82** | 23 · 211 |
| new drawing requests, 200 | 19 · **64** | 62 · 123 |
| a node referred to without its name, 160 | 11 · **50** | 6 · 59 |
| changes to a prepared drawing, 300 | **82** · 80 | 267 · 264 |
| two messages, the second points back, 160 (development) | 30 · **38** | 55 · 75 |
| written requests no fit trains on, 261 (development) | 4 · **48** | 24 · 103 |

decomposition90, messages with several changes, each model on its built page with the live reader and its own splitter: exact, requested changes reached, messages with unasked changes.

| Suite | `repair112` | candidate |
| --- | ---: | ---: |
| controls, 100 | 78 · 58 of 70 · 13 | 76 · 57 · **19** |
| independent, 100 | 49 · 210 of 292 · 11 | **60** · 231 · 13 |
| dependent, 100 | 46 · 202 of 282 · 17 | 46 · 203 · **34** |

The bar for a model to publish, unasked changes no more than `repair112`, is not met. The staged site and the loader path give the same drawing for the candidate in all 1,049 cases of the five sets and the same grade in all 300 changes.

## Done since the review of 00:29

- **"It" after a mention**, the rule of the review, in the virtual machine: a message that changes nothing and names one node makes it the node talked about. Candidate unchanged: the group 13 → 19 of 20, the set 69 → 75 whole. Order words are decided: the bare ordinals (the first, the second one, the last) point back when the message before named two nodes or more; "the first node" is left to the drawing. Both in a test.
- **Name rule repaired**: a nominal that runs into the label of another node says nothing about the name on that side, and a word the drawing uses for a node ends a name. Changes to a prepared drawing 262 → 264; the rows of the earlier batch that the rule had changed are right again.
- **Fit 1, read and dropped.** It changed two things, as the review says: a lookup taught before the acknowledgement of a remark about one node, and 2,908 earlier rows kept with the drawing of today. Against the candidate, same tools: taught 208 · 211, drawing 122 · 123, references 65 · 59, held-out 100 · 103, two messages 75 · 75, changes to a prepared drawing **250 · 264**, more unasked nodes and arrows. Which of the two did it is not known. Both are taken back: a remark is taught as an acknowledgement, and only rows that give their recorded drawing are kept.
- **Version 3 of execution**, under test: the structure words by one rule over both batches, 1,159 words. The list of version 2 came from the new batch alone and hides one use in five of the words outside names in the earlier rows: select, duplicate, inspect, resize, replace, erase, clone, colours and shapes, and the words Knowledge and profile requests turn on.
- **Earlier rows of every kind in their conversations**: 178,748 of 183,762 can be packed for the new versions, the turns before a row replayed as recorded. Left out: 4,026 give another drawing than recorded, 978 are stopped by a question of the size rule, 10 other.

## Running

Fit 2, rows taught through the register, on the data of fit 1; then fit 3, word dropout, against fit 2. Both are comparisons only: they carry the loss of fit 1. Data of version 3 is being packed.

## Tested and dropped

- A list of 9,230 structure words with labels on the drawing always names: unasked changes up, taught wordings 199 against 211.
- The focus wire shown to the policy: stopped before its fit.
- Three more layers, the history shown, the content of the drawing shown: within two points on single requests.

## Found

- Unasked nodes of the candidate, held-out wordings and new drawing requests, 100: the hint of the policy itself in 82 (40 ordinary words, 23 a name with extra words, 19 a piece of a name), a change by a tool in 18. Unasked arrows: 100 between asked nodes, 87 with an unasked node, 36 reversed; the policy chains a list after a verb it does not know. Whole drawings by nodes asked: two 43 of 64, three 87 of 154, four 59 of 146, five 20 of 54, six 7 of 24, more 4 of 10.
- "The same for X", 20 cases: none right for either model. The policy finds X and is not shown what was done before; no tool repeats the last change on another node.
- The size rule asks a question on 978 rows whose taught call is right ("too small, grow it", "shrink it to tiny"). An earlier test requires the question for opposing cues, so it is left as it is.

Not measured on the candidate: Knowledge, profile, lookup41, long stories.
