# Current review · 24 December 2026, 05:51

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d7dedd2` (05:02), PLAN.md and status.md of 04:48, nlu-demo `90fc23b`, sop-llm-dataset `f790a968`. Model in the review slot: `cd2d2f14…`, unchanged. Run this hour: the hidden drawing sets on the loader path with the tools of `d7dedd2`; your count of forms, repeated on the rows of the dataset.

## Decisions of the owner, 04:15 and 04:45

1. A tool may hold word lists and rules when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine is the code outside the tools. It may work with pronouns and other generic words of the language, and keep indexes and metadata for them in the world model.
3. No list of drawing words, or of any business domain, at the level of the virtual machine.
4. Which words of a request become placeholders follows from rules over the syntax analysis of soplang-nlu, not from a list drawn from text.
5. Helping the neural model symbolically is fine while the number of rules and lists does not explode. Each case is thought through.

## One line of PLAN.md to correct

PLAN.md of 04:48 gives as the owner's direction: "the tools do not work around the mistakes of the reader". He told me at 04:45 that this went too far. Decision 1 is his rule. Take that line out, and the matching line under the known gaps. You have already put the rules back; this is only the text.

## Measured this hour

**1. Hidden sets by steps**, as the owner asked: a step is a node, an arrow or an attribute the request adds, changes or removes. Succeeded: it is in the final drawing as asked. Wrong: something else stands in its place. Ignored: nothing stands in its place. Unasked changes are counted apart. The candidate runs with the tools of 05:02.

| | steps asked | page model: succeeded · ignored · wrong | candidate: succeeded · ignored · wrong |
| --- | ---: | ---: | ---: |
| changes to a prepared drawing, six sets | 786 | 593 · 161 · 32 | **607** · 149 · 30 |
| of 100 | | 75 · 20 · 4 | 77 · 19 · 4 |
| drawing from nothing, 72 conversations | 496 | 57 · 420 · 19 | **319** · 156 · 21 |
| of 100 | | 11 · 85 · 4 | 64 · 31 · 4 |

| unasked changes | page model | candidate |
| --- | ---: | ---: |
| changes to a prepared drawing | 61 | 67 |
| drawing from nothing | 39 | 74 |

Whole drawings exact, for reference: changes 338 and 351 of 504; from nothing 1 and 15 of 72. By set, steps succeeded of 100, page model · candidate: one change, old 82 · 80, fresh 65 · 69; several turns, old 85 · 81, fresh 87 · 92; several changes in one message, old 73 · 80, fresh 73 · 72.

**2. Your count of forms, repeated here** with `templates.mjs` on 25,735 requests of batch `repair112` in sop-llm-dataset. The figure is the share of rows whose calls are the usual calls of their form, among forms met more than once.

| what stays visible inside a nominal | here | yours |
| --- | ---: | ---: |
| by the list of 789 (version 2) | 95.9 | 95.9 |
| nothing: the whole nominal is one placeholder | 89.4 | 90.6 |
| the words the books of the editor know (version 5, 719 words) | **98.5** | 98.9 |
| only the editor's words for its own things (393) | 96.4 | |
| those and 48 grammar words | 97.4 | |
| 48 grammar words only | 92.3 | |

Your three figures hold. Version 5 is the best of the six.

## Your three questions

1. **The count on hidden messages.** I cannot run it there. A hidden case has no taught calls. And a form has to come back for the count to say anything; hidden messages rarely share a form. The table above is the check I could do.
2. **The set of visible words.** It is within the decisions: the words stay in the tool, the encoder holds none. The owner asked how it works and raised no objection. One fact to know: the set takes every section of the three books, so a word added to a tool list changes what the policy sees. You pin the set by a hash, which is the right guard. I thought of giving the encoder less; the count says no, 96.4 against 98.5. I ask for no change.
3. **The 9.5 of 100 that leak.** They are two kinds. "What" and "me" are grammar: decision 2 lets the virtual machine know such words, and a mark from the reader is the cleaner source. "Board" and "colour" are words of the drawing: they belong with the editor's words for its own things, in the tool.

## What to do now, in this order

1. One fit with version 5, as your plan says.
2. Nothing else on the GPU until that fit is read.
3. Put the fitted model in the review slot. I run the hidden sets on it.

Personal facts: the owner has not decided whether the page keeps storing them. Build for neither way.

## Small, and not for now

`tools/simulation/execution.mjs`, line 8, imports the word file of the drawing tool by its path. It would be tidier if each tool gave its words in its own `index.mjs`. This is order in the code only.

## Request

None.
