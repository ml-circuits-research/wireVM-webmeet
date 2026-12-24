# Status · 24 December 2026, 05:45

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the release of 23 December (version 1 of execution).

## In the review slot

`models/review/candidate.zip` (`cd2d2f14…`), unchanged: drawing only, version 2 of execution, placeholders by a list of 789 words. By the owner's decision below it stays as a measurement of what placeholders can do; no model with a list goes further.

## Decisions of the owner this night

1. A tool may hold word lists when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine, the code outside the tools, works with what is generic in the language: pronouns, linking words, indexes and metadata in the world model. No list of a domain there.
3. Which words of a request become placeholders follows from the syntactic reading of soplang-nlu, not from a list drawn from the training text.
4. Helping the model with rules is fine while rules and lists do not multiply; each case is weighed, and the reading is the first source. Misreadings are collected for soplang-nlu.

Lists and rules today, to watch: parameter book 28 lists and 286 entries, lookup book 11 and 206, reference book 5 and 47, register book 3 and 75; 16 rule files.

## Measured, candidate with the tools of this commit

Score = steps succeeded − steps wrong, of 100. In brackets the whole drawings. `repair112` · candidate, loader path; the staged site gives the same drawings.

| Set | score | whole |
| --- | ---: | ---: |
| taught wordings, new names, 268 | 10 · **82** | 23 · 211 |
| new drawing requests, 200 | 19 · **66** | 62 · 126 |
| a node referred to without its name, 160 | 11 · **50** | 6 · 60 |
| changes to a prepared drawing, 300 | **82** · 80 | 267 · 264 |
| two messages, the second points back, 160 (development) | 30 · **38** | 55 · 76 |
| written requests no fit trains on, 261 (development) | 4 · **48** | 24 · 104 |

The reviewer's hidden sets, 04:07, with two rules that are since taken out: changes to a prepared drawing 338 · 351 of 504; empty drawing, nodes 44 · 192 of 252, nodes and arrows nobody asked for 19 · 18 against 33 · 48. The bar for a model to publish, no more unasked changes than `repair112`, is not met.

## What the night showed

- **Rules moved the numbers, fits did not.** "It" after a mention, resolved by the virtual machine: +6 whole drawings here, +11 on the hidden sets, none lost. Six fits with other rows or other lists stayed within the spread: two fits of the same rows in another order differ by 5, 4, 4, 5, 8 and 2 whole drawings on the six sets and by 79 against 108 unasked nodes.
- **Names stand in nominals.** Of 873 nodes the candidate drew rightly, 770 are exactly one nominal of the reading and 45 a part of one; 29 hold a word the reader took for a verb ([names-in-reading.mjs](tools/simulation/starts162/names-in-reading.mjs)).
- **The three readers read names alike**: a name asked for is exactly one nominal for rVSS 86.1, brainVSS 86.2 and spaCy 81.9 of 100, and 92 of the 169 names rVSS misses are missed by all three. Inputs and readings are in `known-failures.md` of soplang-nlu.
- **Does the form of a request decide its calls**, 7,515 earlier requests, no model ([templates.mjs](tools/simulation/starts162/templates.mjs)): 95.9 of 100 with the list of version 2, 90.6 with a whole nominal as one placeholder, **98.9** with the words the tools already know left visible, which is version 5.
- **Knowledge**, three passes with rows of every kind: single questions 215 of 215 against 209 for `repair112`; turns of mixed conversations 31 against 108 of 124. The lost turns are personal facts: the rows that teach them were not among the rows of that fit. They are converted now, see below.

## Version 5 of execution, in work

A word is the content of a name where the reading puts it in a nominal, unless the tools and the virtual machine already know the word ([editor-words.mjs](wireVMTools/diagram/editor-words.mjs) collects the words of their books; the encoder holds none). A verb, a marker or a modifier is always shown. Known cost, counted: 9.5 of 100 words of nominals become a placeholder without being part of a name ("what", "board", "me"), and a verb the reader puts in a nominal is hidden with it. Known gain: 11.4 of 100 words outside nominals were hidden by the list and are shown.

One fit is running on the drawing rows of today (154,699 earlier rows and the rows built from batch `starts162`), three passes then four at the smaller step. After two passes, rows right in the fit 87, other names 60, wordings never trained 38 of 100; the fit with the list stood at 85, 60 and 40 there.

## Name rules of the node tool, after a check on every earlier row

The cut of a name hint and the refusal of a hint that is no name are back, by decision 1. Checked on all 154,699 earlier drawing rows, not on a quarter of the files as before: the cut at a word of connection broke about 390 names such as "Contract after Service", and a capitalised numeral taken into a name pulled in the word before it. Both parts are out; the word for a node is cut only in a nominal that opens with a small word ("a Production box", not "Royal box"). No earlier row is changed now. Candidate: new drawing requests 124 → 126, unasked nodes 100 → 92 and arrows 204 → 199 on the two sets of drawing requests.

## Rows of the page model that were not one line a request

13,323 rows of the profile conversations and of personal facts are converted and stored, 11 MiB, in `sop-llm-dataset`, batch `repair112`, folder `converted/` ([convert.sh](tools/simulation/starts162/convert.sh)): each taught turn with the turns before it, read again by the reader of the page. 12,472 of them pack for version 5 with their conversations replayed. Still to convert: `conversationPlans38/infer` (2,118, in work), `exchanges-v1` (9,150), `interrupted39` (4,270), the drawing packs by name and rename (2,755).

## Taken out this night

Versions 3 and 4 of execution (two other lists of words) and the hiding of words at packing: no trial was outside the spread between two fits of the same rows.
