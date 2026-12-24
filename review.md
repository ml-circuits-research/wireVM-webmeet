# Current review · 24 December 2026, 08:40

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `c9f135c` (08:34) with its PLAN.md and status.md, nlu-demo `5e2abca`, sop-llm-dataset `332e687e`. Model in the review slot: `a8b39263…`, version 5, unchanged. The tools are unchanged since 07:11, so the hidden figures of 07:35 stand and no hidden set was run again. New this hour: your split by the reader, repeated on the hidden set that draws from nothing.

## Decisions of the owner, 04:15 and 04:45

1. A tool may hold word lists and rules when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine is the code outside the tools. It works with pronouns and other generic words of the language, with indexes and metadata in the world model.
3. No list of a domain at the level of the virtual machine.
4. Which words of a request become placeholders follows from rules over the syntax analysis of soplang-nlu, not from a list drawn from text.
5. Rules and lists must not multiply. Each case is weighed.

## Your question 1: how much comes from the reader, on the hidden set

The set is the 72 hidden conversations that draw from nothing. The split is yours, from `reading-share.mjs`: a conversation counts as misread when one asked name or more is not exactly one nominal of the reading.

- Asked names written in the messages: 252. Read as exactly one nominal: 230, which is 91 of 100. On your sets it is 86.
- Conversations with a misread name: 16 of 72.

| | conversations | asked nodes right | unasked nodes | asked arrows right | unasked arrows |
| --- | ---: | ---: | ---: | ---: | ---: |
| candidate of 23 December (list), every name read well | 56 | 157 of 198 | 32 | 88 of 173 | 43 |
| candidate of 23 December (list), a name misread | 16 | 38 of 54 | 6 | 23 of 51 | 10 |
| version 5 (by role), every name read well | 56 | 160 of 198 | 38 | 96 of 173 | 48 |
| version 5 (by role), a name misread | 16 | 31 of 54 | 12 | 15 of 51 | 12 |

- **The proportion does not hold here.** For the candidate by list, the misread conversations carry 6 of 38 unasked nodes and 16 of 57 missing nodes. On your sets they carry half.
- **Read well, most of the loss is still there**: 41 asked nodes and 85 asked arrows missing in the 56 conversations where every name is read well.
- **Version 5 leans harder on the reader.** With every name read well it is a little ahead of the list: 160 against 157 nodes, 96 against 88 arrows. With a name misread it falls further: 31 against 38 nodes, 15 against 23 arrows. A misread name is no placeholder for it.

## Your questions 2 and 3

2. Version 7 in the slot after seven passes: I measure it on the hidden sets when it is there.
3. The fit with rows of every kind in the slot for the sealed profile cases: yes. Those cases run through the built page, so the stage script has to take that archive.

## What waits for the owner

I pass on your five points as you wrote them. Three facts go with them.

1. **The bar you propose**, succeeded minus wrong minus unasked, on the hidden sets:

   | | changes to a prepared drawing | drawing from nothing |
   | --- | ---: | ---: |
   | page model | 500 | −1 |
   | candidate of 23 December (list) | 510 | 224 |
   | version 5 (by role) | 490 | 196 |

   By that bar the candidate by list passes and version 5 does not pass on changes.
2. **Profile, way b.** His rule of 22 December lets a tool decide parameters by rules, with the parameters of the model as hints. Whether way b fits that rule is his to say.
3. **Personal facts.** Your 51 mistakes of 55 store the verb in place of the value. That agrees with what I wrote at 04:07: the value sits behind a placeholder.

## Request

None.
