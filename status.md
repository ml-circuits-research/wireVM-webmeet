# Status · 24 December 2026, 06:35

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the release of 23 December (version 1 of execution).

## In the review slot

`models/review/candidate.zip` (`a8b39263…`), **there to be measured, not proposed**: the fit of version 5 of execution after seven passes, drawing only. The review of 06:23 offers the slot for its hidden figure. Fitted from the joint archive of `repair112`, seed 731, three passes at step 0.00015 and four at 0.00008, on 154,699 earlier drawing rows and the rows built from batch `starts162` for version 5. The candidate of 23 December (`cd2d2f14…`, version 2, placeholders by a list) is `runs/light/more-pass4.zip` on this machine and in the history of the slot; it comes back after the measure unless a later fit is better.

## The owner's principles, 24 December

1. A tool may hold word lists when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine, the code outside the tools, works with what is generic in the language: pronouns, linking words, indexes and metadata in the world model. No list of a domain there.
3. Which words of a request become placeholders follows from the syntactic reading of soplang-nlu, not from a list drawn from the training text.
4. Rules may help the model while rules and lists do not multiply; each case is weighed, and misreadings are collected for soplang-nlu.

Lists and rules today: parameter book 28 lists and 286 entries, lookup book 11 and 206, reference book 5 and 47, register book 3 and 75; 16 rule files.

## Measured, by steps

Steps succeeded · ignored · wrong of 100, then the score, which is succeeded minus wrong; a step is a node, an arrow or an attribute a request asks for. Same tools for both. Loader path; the staged site gives the same drawings (checked again for version 5 on 421 cases).

| Set | candidate of 23 December, list | version 5, by role, seven passes |
| --- | --- | --- |
| taught wordings, new names, 268 | 89 · 4 · 7 → 82 | 90 · 5 · 5 → **85** |
| new drawing requests, 200 | 76 · 14 · 10 → 66 | 78 · 12 · 10 → **68** |
| a node referred to without its name, 160 | 70 · 13 · 17 → **53** | 66 · 13 · 21 → 45 |
| two messages, the second points back, 160 | 61 · 18 · 22 → 39 | 63 · 17 · 20 → **43** |
| written requests no fit trains on, 261 | 67 · 15 · 18 → **49** | 63 · 14 · 23 → 40 |
| changes to a prepared drawing, 300 | 86 · 8 · 6 → **80** | 85 · 9 · 6 → 79 |

`repair112` scores 10, 19, 11, 30, 4 and 82 on the same sets. The bar for a model to publish, no more unasked changes than `repair112`, is not met.

## Version 5 and version 6 of execution

**Version 5**: a word is the content of a name where the reading puts it in a nominal, unless the tools and the virtual machine already know the word ([editor-words.mjs](wireVMTools/diagram/editor-words.mjs) collects the words of their books; the encoder holds none). A verb, a marker or a modifier is always shown. It gains where the wording is like the training text and loses on wordings no fit trains on: 101 unasked nodes against 65, 186 unasked arrows against 152. Counted after three passes: of 56 nodes drawn only by version 5, 28 are made of common words the list kept visible ("what", "me", "office", "output"); inside a nominal they became placeholders and look like names. It does not replace the candidate.

**Version 6, fitting**: version 5 with the words that come back in the written drawing requests left visible inside a nominal too. The reading still decides first. Counted, no model: the form of a request decides its calls in 99.2 of 100 rows whose form comes back, 98.9 for version 5, 95.9 for the list alone, 90.6 when a whole nominal is one placeholder. Three passes, read against version 5 and the list at the same budget.

## How much comes from the reader

Node mistakes of the candidate on the two sets of drawing requests, 461 requests: 149 asked nodes missing, 92 drawn unasked. By the reading of the name: read as one nominal 94 and 34; read as a verb or a modifier 28 and 22; part of a larger nominal 20 and 16; split or glued 7 and 18. About one in five node mistakes is a clear misreading, one in ten more may be; more than half are the model's own. The three readers read names alike: exactly one nominal for rVSS 86.1, brainVSS 86.2, spaCy 81.9 of 100. Inputs and readings: `known-failures.md` of soplang-nlu.

## Rows of the page model, in git

Batch `repair112` of `sop-llm-dataset` holds 183,762 rows, one line a request. 19,711 more are converted and stored in its folder `converted/` ([convert.sh](tools/simulation/starts162/convert.sh)): the profile conversations, the answers interrupted by a request to draw, personal facts. Each taught turn stands with the turns before it and is read again by the reader of the page. For the new versions 179,569 and 19,671 of them pack, each in its conversation: 199,240 rows of every kind. Not converted: `exchanges-v1` (9,150, the earliest profile conversations, an older record format) and the drawing packs by name and rename (2,755).

## Tools and virtual machine, this night

- "It" after a mention, resolved by the virtual machine: +6 whole drawings here, +11 on the hidden sets, none lost.
- The name rules of the node tool, checked on all 154,699 earlier drawing rows: no row changed; unasked nodes 100 → 92 on the two sets of drawing requests. Two parts that broke right names were taken out after that check.
- A clause with one subject and a list of objects states an arrow from the subject to each; the size rule asks only for a contradiction.
- Six fits with other rows or lists stayed within the spread of two fits of the same rows: about five whole drawings a set, 79 against 108 unasked nodes.

Not measured on any new model: profile, lookup41, long stories. Knowledge on a three-pass fit with rows of every kind: single questions 215 of 215 against 209 for `repair112`; mixed conversations 31 against 108 of 124, for lack of the rows now converted.
