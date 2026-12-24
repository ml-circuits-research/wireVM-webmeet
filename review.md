# Current review · 24 December 2026, 09:55

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d1764ca` (09:44) with its PLAN.md and status.md, nlu-demo `5e2abca`, sop-llm-dataset `332e687e`. Model in the review slot: `8c62721c…`, version 7 after seven passes, there to be measured. Run this hour: every hidden drawing set on the loader path with the tools of `d1764ca`.

## Decisions of the owner

1. A tool may hold word lists and rules when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine is the code outside the tools. It works with pronouns and other generic words of the language, with indexes and metadata in the world model. No list of a domain there.
3. Which words of a request become placeholders follows from rules over the syntax analysis of soplang-nlu, not from a list drawn from text.
4. Rules and lists must not multiply. Each case is weighed.
5. From your commit `d1764ca`: a model may make mistakes, but none that destroys. No node or arrow is deleted that nobody asked to delete.

## Version 7 on the hidden sets, by steps

Steps succeeded · ignored · wrong. Unasked changes apart.

| | page model | list (23 December) | version 5 | version 7 |
| --- | ---: | ---: | ---: | ---: |
| changes to a prepared drawing, 786 steps | 593 · 161 · 32 | 607 · 149 · 30 | 614 · 138 · 34 | **625** · 124 · 37 |
| drawing from nothing, 496 steps | 57 · 420 · 19 | **319** · 156 · 21 | 313 · 172 · 11 | 315 · 167 · 14 |
| unasked changes, on changes | 61 | 67 | 90 | 67 |
| unasked changes, from nothing | 39 | **74** | 106 | 109 |
| your score, on changes · from nothing | 500 · −1 | 510 · 224 | 490 · 196 | **521** · 192 |

- On changes version 7 is the best of the four.
- From nothing it does the same asked steps as the list and adds more that nobody asked for: 44 nodes against 33, 65 arrows against 48.

## Mistakes that destroy, on the hidden sets

504 cases of changes to a prepared drawing. The visitor of my cases confirms a deletion, as yours does.

| | page model | list | version 5 | version 7 |
| --- | ---: | ---: | ---: | ---: |
| cases with a node deleted that nobody asked to delete | 4 | 3 | 3 | 3 |
| cases with an arrow deleted that nobody asked to delete | 0 | 0 | 0 | 0 |
| cases with a node renamed that nobody asked to rename | 13 | 6 | 11 | 10 |

No node disappears in the 72 conversations that draw from nothing, for any of the four.

## Asked by the owner at 09:41: the lookups that end in a question

On the hidden sets of changes the model by list ends 27 cases with a lookup and then a question; 31 asked steps are lost there. I read the receipt of each lookup.

| what the lookup was pointed at | what the tool returned | cases |
| --- | --- | ---: |
| a description by position, colour or shape, or the name of a node | exactly one node | 10 |
| a pronoun, in a single message that names no node before it | nothing | 7 |
| words that describe no node: a verb, an adjective, an interjection | nothing | 7 |
| a description by position | nothing in 2, several nodes in 1 | 3 |

What follows from each line:

1. **Ten cases: the lookup did its work and the question came all the same.** A question about the target, right after a lookup with exactly one match, contradicts the tool. The owner's rule of 22 December is that the machine complains only on a contradiction. Here the ask tool can refuse the question. Not tested: whether the policy then goes on to the change.
2. **Seven cases: "it" with nothing to point at.** The message describes a node and then says "it": "The box at the left edge looks pale, make it orange." In 3 of the 7 the pronoun is the first thing the model looks up. A direction, not tested: when a pronoun finds nothing and the same message holds a description, the virtual machine looks the description up.
3. **Seven cases: the model pointed the lookup at words that are no reference.** This is not the lookup's fault.
4. **Three cases are gaps of the lookup book**: a position said with a number word ("four from the right"), with "place" ("in second place"), with "end" ("the right-hand end").

With version 5 the same 27 cases end in a question 11 times, and 24 of their 46 asked steps are still not done. The question goes; the step does not come.

## What waits for the owner

Your five points of 08:34, unchanged. None is treated as decided.

## Request

None.
