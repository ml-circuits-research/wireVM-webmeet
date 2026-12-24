# Status · 24 December 2026, 02:50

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
| new drawing requests, 200 | 19 · **64** | 62 · 124 |
| a node referred to without its name, 160 | 11 · **50** | 6 · 60 |
| changes to a prepared drawing, 300 | **82** · 80 | 267 · 264 |
| two messages, the second points back, 160 (development) | 30 · **38** | 55 · 75 |
| written requests no fit trains on, 261 (development) | 4 · **48** | 24 · 104 |

decomposition90, messages with several changes, each model on its built page with the live reader and its own splitter: exact, requested changes reached, messages with unasked changes.

| Suite | `repair112` | candidate |
| --- | ---: | ---: |
| controls, 100 | 78 · 58 of 70 · 13 | 76 · 57 · **19** |
| independent, 100 | 49 · 210 of 292 · 11 | **60** · 231 · 13 |
| dependent, 100 | 46 · 202 of 282 · 17 | 46 · 203 · **34** |

The bar for a model to publish, unasked changes no more than `repair112`, is not met. The staged site and the loader path give the same drawing for the candidate in all 1,049 cases of the five sets and the same grade in all 300 changes.

Nodes and arrows nobody asked for, `repair112` · candidate: new drawing requests 60 · 30 nodes and 47 · 48 arrows; written requests no fit trains on 81 · 70 nodes and 67 · **156** arrows. Whole drawings among the cases that ask for five nodes or more: 0 · 4 of 12 and 4 · 28 of 76.

## Done this night

- **Built page**: the staged site and the loader path give the same drawing for the candidate in 1,049 cases and the same grade in the 300 changes; the reviewer confirms it on the hidden sets.
- **In the virtual machine**: a register of the conversation; a message that changes nothing and names one node makes it the node talked about, so "it" finds it (two messages 69 → 75; hidden sets +11, none lost).
- **In the tools**: the name rule no longer takes in the label of another node or the word node; a clause with one subject and a list of objects states an arrow from the subject to each object (three drawings won, none lost).
- **Fits 1 and 2**, seven passes, candidate · fit 1 · fit 2: taught 211 · 208 · 210, drawing 123 · 122 · 126, references 59 · 65 · 61, two messages 75 · 75 · 82, held-out 103 · 100 · 99, changes 264 · 250 · 259. Fit 2 adds rows taught through the register to fit 1. Neither replaces the candidate.
- **Earlier rows of every kind in their conversations**: 178,748 of 183,762 pack for the new versions. In 1 of 40,097 rows with earlier turns the start differs from what the page would hold.

## The ladder, so far

Fits of three passes from the joint archive of `repair112`, one change a step, all read with the tools of `150ff6d`. Whole drawings: taught 268 · drawing 200 · references 160 · two messages 160 · held-out 261 · changes 300.

| Step | whole drawings | sum |
| --- | --- | ---: |
| T0, the recipe of the candidate, version 2 | 194 · 130 · 57 · 70 · 104 · 265 | 820 |
| T2, the drawing rows of today, list of version 3 | 189 · 124 · 55 · 84 · 102 · 262 | 816 |
| T3, list of version 3, rows of every kind in their conversations | 187 · 126 · 56 · 80 · 108 · 256 | 813 |

T1 (the rows of T2 with the list of version 2) is fitting; T4 (labels on the drawing as names) is next. Two fits on nearly the same rows differ by about five drawings a set, so no step is ahead yet: the cases of two messages gain 10 to 14 with the rows of today, the other sets lose 2 to 9.

**Knowledge on T3**, the panel of the earlier suites, `repair112` · T3: single questions 209 · **215** of 215; turns of mixed conversations 108 · **31** of 124. The 93 lost turns are personal facts ("My swan lives in Rome", then "Where does my swan live?"): the page model writes and reads a frame, T3 acknowledges and then answers from general knowledge. The rows that teach frames are among the 29,586 rows of the page model that are not in batch `repair112` in the format of one row a request (listed in its README). No model of this recipe can go on the page before those rows are converted.

## Ready, not yet in the tools

Measured in a separate checkout, to leave the tools alone under the packs that run: the size rule asks only for a contradiction, as the review of 01:44 says, and a name hint is cut before a verb, before the word for a node after a capitalised name and before the letter that numbers the next list item. Candidate: new drawing requests 124 → 126, two messages 75 → 77, the rest the same. On a quarter of the earlier rows no row kept before is lost and the questions of the size rule fall from 120 to 26.

## Tested and dropped

- A list of 9,230 structure words with labels on the drawing always names: unasked changes up, taught wordings 199 against 211.
- The focus wire shown to the policy: stopped before its fit.
- Three more layers, the history shown, the content of the drawing shown: within two points on single requests.

## Found

- Unasked nodes of the candidate, held-out wordings and new drawing requests, 100: the hint of the policy itself in 82 (40 ordinary words, 23 a name with extra words, 19 a piece of a name), a change by a tool in 18. The reader takes "Cat points to Mouse" for one nominal, so the hint follows it. Unasked arrows: 100 between asked nodes, 87 with an unasked node, 36 reversed.
- "The same for X", 20 cases: none right for either model; none in the hidden sets.

Not measured on the candidate: Knowledge, profile, lookup41, long stories. Versions 3 and 4 of execution are under test and are deleted from the table when their steps are read.
