# Status · 24 December 2026, 07:32

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the release of 23 December (version 1 of execution).

## In the review slot

`models/review/candidate.zip` (`a8b39263…`), **there to be measured, not proposed**: version 5 of execution after seven passes, drawing only, as the review of 06:23 offered. Joint archive of `repair112`, seed 731, three passes at step 0.00015 and four at 0.00008, on 154,699 earlier drawing rows and the rows built from batch `starts162`. The candidate of 23 December (`cd2d2f14…`, version 2, placeholders by a list) is in the history of the slot and comes back unless a later fit is better.

The owner's principles of 24 December stand as [review.md](review.md) lists them: domain words in the tools, generic language in the virtual machine, placeholders from the syntactic reading, few rules and lists. Lists today: parameter book 28 lists and 286 entries, lookup book 11 and 206, reference book 5 and 47, register book 3 and 75; 16 rule files.

## Measured, by steps

Steps succeeded · ignored · wrong of 100, then the score, which is succeeded minus wrong; a step is a node, an arrow or an attribute a request asks for. Seven passes each, same rows, same tools. Loader path; the staged site gives the same drawings (checked for version 5 on 421 cases).

| Set | candidate of 23 December, list | version 5, by role | version 6, by role and list |
| --- | --- | --- | --- |
| taught wordings, new names, 268 | 89 · 4 · 7 → 82 | 90 · 5 · 5 → **85** | 88 · 5 · 6 → 82 |
| new drawing requests, 200 | 76 · 14 · 10 → 66 | 78 · 12 · 10 → **68** | 75 · 14 · 12 → 63 |
| a node referred to without its name, 160 | 70 · 13 · 17 → **53** | 66 · 13 · 21 → 45 | 71 · 11 · 18 → **53** |
| two messages, the second points back, 160 | 61 · 18 · 22 → 39 | 63 · 17 · 20 → 43 | 65 · 17 · 18 → **47** |
| written requests no fit trains on, 261 | 67 · 15 · 18 → **49** | 63 · 14 · 23 → 40 | 65 · 14 · 21 → 44 |
| changes to a prepared drawing, 300 | 86 · 8 · 6 → **80** | 85 · 9 · 6 → 79 | 84 · 8 · 8 → 76 |
| whole drawings, of 1,349 | 841 | 839 | **854** |
| unasked nodes on the wordings no fit trains on | **65** | 101 | 82 |

Two fits of the same rows differ by about five whole drawings a set, so the three are level on whole drawings; the unasked nodes on unseen wordings are the difference that stands. `repair112` scores 10, 19, 11, 30, 4 and 82 on the same sets. The bar for a model to publish, no more unasked changes than `repair112`, is not met.

## Placeholders by the role in the reading: versions 5, 6 and 7

All three are tests. Same rows, three passes each, same tools; score, then whole drawings.

| Set | list, version 2 | version 5 | version 6 |
| --- | --- | --- | --- |
| taught wordings, new names | 73 · 186 | 76 · 196 | **77** · 196 |
| new drawing requests | 65 · 123 | 64 · 127 | 65 · **128** |
| a node referred to without its name | 52 · 56 | 51 · 56 | 52 · **58** |
| two messages, the second points back | **49** · 83 | 46 · 82 | 48 · **86** |
| written requests no fit trains on | **48 · 104** | 38 · 86 | 43 · 94 |
| changes to a prepared drawing | 79 · 263 | 79 · 265 | 77 · 265 |

- **Version 5**: a word is the content of a name where the reading puts it in a nominal, unless the tools already know the word ([editor-words.mjs](wireVMTools/diagram/editor-words.mjs); the encoder holds none). A verb, a marker or a modifier is always shown. On wordings no fit trains on it draws 97 unasked nodes against 58: common words in nominals ("what", "office", "output") became placeholders.
- **Version 6**: version 5 with the 789 words that come back in the written drawing requests left visible in a nominal too. It wins back half of that loss, 83 unasked nodes. The list is drawn from text; the owner decides whether that fits principle 3. Its seven-pass fit (`8ec96218…`, in the table above) can go to the slot after version 5 is measured there.
- **Version 7**, data in work: version 6 with one code for a word outside a nominal that the model has no learned vector for. Counted with the encoder: 9.3 of 100 words outside nominals in the wordings no fit trains on ("lends", "listens"), 2.6 to 7.6 in the other sets, nearly all verbs. Words of grammar stay as they are by their slot in the reading (auxiliary, negation, conjunction, marker), with no list.
- **A defect of the list, found on the way**: it holds "don't" and "it's" whole, the reader gives "do" and "n't". In every fit by list, the candidate of 23 December among them, a short negation was a placeholder. By role it is shown. No loss shows on my sets: 33 of 1,049 requests hold a short negation, and the candidate draws 21 of them whole, 64 of 100 against 56 elsewhere.
- Counted, no model. A name is exactly one placeholder ([name-forms.mjs](tools/simulation/starts162/name-forms.mjs)): list 55.8, version 5 64.7, version 6 54.4 of 100; "written as a name" (capital inside the sentence, digit, quotes, label of the drawing) 41.7, many names of that batch being in small letters. The form of a request decides its calls ([templates.mjs](tools/simulation/starts162/templates.mjs)): list 95.9, version 5 98.9, version 6 99.2 of 100.

## How much comes from the reader

Node mistakes of the candidate of 23 December on 461 drawing requests: 149 asked nodes missing, 92 drawn unasked. About one in five is a clear misreading of the name (read as a verb or a modifier, split or glued), one in ten more may be; more than half are the model's own. The three readers read names alike: exactly one nominal for rVSS 86.1, brainVSS 86.2, spaCy 81.9 of 100. Inputs and readings: `known-failures.md` of soplang-nlu.

## Rows of the page model, in git

Batch `repair112` of `sop-llm-dataset` holds 183,762 rows. 19,711 more are converted and stored in its folder `converted/` ([convert.sh](tools/simulation/starts162/convert.sh)): profile conversations, answers interrupted by a request to draw, personal facts; each taught turn stands with the turns before it. For the new versions 199,240 rows of every kind pack. Not converted: `exchanges-v1` (9,150, an older record format) and the drawing packs by name and rename (2,755).

## Tools and virtual machine, this night

- "It" after a mention, resolved by the virtual machine: +6 whole drawings here, +11 on the hidden sets, none lost.
- The name rules of the node tool, checked on all 154,699 earlier drawing rows: none changed; unasked nodes 100 → 92.
- A clause with one subject and a list of objects states an arrow to each; the size rule asks only for a contradiction.
- Six fits with other rows or lists stayed within the spread of two fits of the same rows: about five whole drawings a set.

Not measured on any new model: profile, lookup41, long stories. Knowledge on a three-pass fit with rows of every kind: single questions 215 of 215 against 209 for `repair112`; mixed conversations 31 against 108 of 124, for lack of the rows now converted.
