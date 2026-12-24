# Status · 24 December 2026, 07:47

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

- **Version 5**: a word is the content of a name where the reading puts it in a nominal, unless the tools already know the word ([editor-words.mjs](wireVMTools/diagram/editor-words.mjs); the encoder holds none). A verb, a marker or a modifier is always shown. On unseen wordings common words in nominals ("what", "office", "output") became placeholders and were drawn.
- **Version 6**: version 5 with the 789 words that come back in the written drawing requests left visible in a nominal too. The list is drawn from text; the owner decides whether that fits his principle on placeholders. Its seven-pass fit is `8ec96218…`.
- **Version 7**, fitting, three passes: version 6 with one code for a word outside a nominal that the model has no learned vector for. Counted with the encoder: 9.3 of 100 words outside nominals in the unseen wordings ("lends", "listens"), 2.6 to 7.6 in the other sets, nearly all verbs. Words of grammar stay as they are by their slot in the reading (auxiliary, negation, conjunction, marker), with no list. To be read against three passes of the others; score on unseen wordings then: list 48, version 5 38, version 6 43.
- **A defect of the list, found on the way**: it holds "don't" whole, the reader gives "do" and "n't", so by the list a short negation was a placeholder. By role it is shown. No loss shows: 33 of 1,049 requests hold one and the candidate draws 21 of them whole.
- Counted, no model. A name is exactly one placeholder ([name-forms.mjs](tools/simulation/starts162/name-forms.mjs)): list 55.8, version 5 64.7, version 6 54.4 of 100; "written as a name" (capital inside the sentence, digit, quotes, label of the drawing) 41.7. The form of a request decides its calls ([templates.mjs](tools/simulation/starts162/templates.mjs)): list 95.9, version 5 98.9, version 6 99.2 of 100.
- **Next on the GPU**: one fit with rows of every kind under version 6, three passes, as a measure of Knowledge and profile under these placeholders. A trial of thirty steps ran.

## How much comes from the reader

The candidate of 23 December on the five sets of drawing cases, 1,049 cases, split by how the reader gave the names a request writes for the first time ([reading-share.mjs](tools/simulation/starts162/reading-share.mjs), no model run).

| Cases | | whole drawings | asked nodes right | unasked nodes | asked arrows right | unasked arrows |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| every new name read as one nominal | 619 | 62 of 100 | 95 of 100 | 53 | 76 of 100 | 227 |
| one name or more not read as one nominal | 160 | 30 of 100 | 80 of 100 | 73 | 54 of 100 | 102 |
| no new name, only nodes of the drawing | 270 | 53 of 100 | 98 of 100 | 14 | 89 of 100 | 78 |

- A misread name is in 15 of 100 cases and carries 73 of the 140 unasked nodes and 123 of the 244 missing nodes. At the rate of the well-read cases about 60 unasked nodes, 90 missing nodes, 85 missing arrows and 50 whole drawings would be won: two fifths of the node mistakes, one sixth of the arrow mistakes.
- The larger part is not the reader: with every name read well, a quarter of the asked arrows is still missing and 227 arrows are drawn unasked.
- On unseen wordings, 35 of the candidate's 65 unasked nodes are an asked name cut or glued: a word of the name read as a verb ("paint shed", "roll call", "transfer tunnel"), a verb read into the nominal ("Clover patch trains drought"), a name the policy runs across a marker ("employee next to mileage log"), lines of a list read as one nominal. Inputs and readings: `known-failures.md` of soplang-nlu. The three readers read names alike: exactly one nominal for rVSS 86.1, brainVSS 86.2, spaCy 81.9 of 100.

## Rows of the page model, in git

Batch `repair112` of `sop-llm-dataset` holds 183,762 rows. 19,711 more are converted and stored in its folder `converted/` ([convert.sh](tools/simulation/starts162/convert.sh)): profile conversations, answers interrupted by a request to draw, personal facts; each taught turn stands with the turns before it. For the new versions 199,240 rows of every kind pack. Not converted: `exchanges-v1` (9,150, an older record format) and the drawing packs by name and rename (2,755).

## Tools and virtual machine, this night

- "It" after a mention, resolved by the virtual machine: +6 whole drawings here, +11 on the hidden sets, none lost.
- The name rules of the node tool, checked on all 154,699 earlier drawing rows: none changed; unasked nodes 100 → 92.
- A clause with one subject and a list of objects states an arrow to each; the size rule asks only for a contradiction.
- Six fits with other rows or lists stayed within the spread of two fits of the same rows: about five whole drawings a set.

Not measured on any new model: profile, lookup41, long stories. Knowledge on a three-pass fit with rows of every kind: single questions 215 of 215 against 209 for `repair112`; mixed conversations 31 against 108 of 124, for lack of the rows now converted.
