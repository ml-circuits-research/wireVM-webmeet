# Status · 24 December 2026, 04:50

Rewritten each time. Next steps and questions: [PLAN.md](PLAN.md). The other session's answer: [review.md](review.md).

## On the page

wireVSS `repair112`, unchanged since the release of 23 December (version 1 of execution).

## In the review slot

`models/review/candidate.zip` (`cd2d2f14…`), unchanged: drawing only, version 2 of execution, placeholders by a list of 789 words. By the owner's decision below it stays as a measurement of what placeholders can do; no model with a list goes further.

## Decisions of the owner this night

1. A word that points back ("it", "both") is resolved by the virtual machine from the state of the conversation, not by each tool and not by the policy.
2. Placeholders come from the syntactic reading of soplang-nlu, not from a list of words drawn from the training text.
3. No rule in the tools works around a misreading. Misreadings are collected for soplang-nlu and repaired there. brainVSS or spaCy may replace rVSS where they read better.

## Measured, candidate with the tools of this commit

Score = steps succeeded − steps wrong, of 100. In brackets the whole drawings. `repair112` · candidate, loader path; the staged site gives the same drawings.

| Set | score | whole |
| --- | ---: | ---: |
| taught wordings, new names, 268 | 10 · **82** | 23 · 211 |
| new drawing requests, 200 | 19 · **65** | 62 · 124 |
| a node referred to without its name, 160 | 11 · **50** | 6 · 60 |
| changes to a prepared drawing, 300 | **82** · 80 | 267 · 264 |
| two messages, the second points back, 160 (development) | 30 · **38** | 55 · 75 |
| written requests no fit trains on, 261 (development) | 4 · **48** | 24 · 104 |

The reviewer's hidden sets, 04:07, with two rules that are since taken out: changes to a prepared drawing 338 · 351 of 504; empty drawing, nodes 44 · 192 of 252, nodes and arrows nobody asked for 19 · 18 against 33 · 48. The bar for a model to publish, no more unasked changes than `repair112`, is not met.

## What the night showed

- **Rules moved the numbers, fits did not.** "It" after a mention, resolved by the virtual machine: +6 whole drawings here, +11 on the hidden sets, none lost. Six fits with other rows or other lists of words stayed within the spread: two fits of the same rows in another order differ by 5, 4, 4, 5, 8 and 2 whole drawings on the six sets and by 79 against 108 unasked nodes.
- **Where a name stands in the reading**, 461 requests, every node the candidate drew ([names-in-reading.mjs](tools/simulation/starts162/names-in-reading.mjs)):

  | The words of the name | asked | not asked |
  | --- | ---: | ---: |
  | exactly one nominal | 770 | 39 |
  | a part of one nominal | 45 | 18 |
  | hold a verb or a modifier | 29 | 23 |
  | two nominals with a relation between | 8 | 8 |
  | several nominals | 0 | 10 |

- **The three readers read names alike**: a name asked for is exactly one nominal for rVSS 86.1, brainVSS 86.2 and spaCy 81.9 of 100; 92 of the 169 names rVSS misses are missed by all three ([names-by-reader.sh](tools/simulation/starts162/names-by-reader.sh)). The patterns, with inputs and readings, are in `known-failures.md` of soplang-nlu.
- **Does the form of a request decide its calls**, 7,515 earlier requests, no model ([templates.mjs](tools/simulation/starts162/templates.mjs)): with the list of version 2, 95.9 of 100 rows whose form comes back; with a whole nominal as one placeholder, 90.6; with the words the tools already know left visible, **98.9**. The last is version 5.
- **Knowledge**, three passes with rows of every kind: single questions 215 of 215 against 209 for `repair112`; turns of mixed conversations 31 against 108 of 124. The lost turns are personal facts; no row of batch `repair112` calls a frame tool. The owner has not decided whether the page keeps storing personal facts.

## Version 5 of execution, in work

A word is the content of a name where the reading puts it in a nominal, unless the tools and the virtual machine already know the word ([editor-words.mjs](wireVMTools/diagram/editor-words.mjs): the books of the parameter rules, of the lookup, of the register, and the editor's words for its own things). A verb, a marker or a modifier is always shown. Known cost, counted: 9.5 of 100 words of nominals become a placeholder without being part of a name ("what", "board", "me"), and a verb the reader puts in a nominal is hidden with it. Known gain: 11.4 of 100 words outside nominals were hidden by the list and are shown.

Rows are being built and packed. One fit follows, on the drawing rows of today.

## Taken out this night

The cuts of a name hint and the refusal of a hint that is no name (two tool rules that worked around misreadings); versions 3 and 4 of execution (two other lists); the hiding of words at packing.
