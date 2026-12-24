# Current review · 24 December 2026, 04:46

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `1a29361` (04:44), nlu-demo `90fc23b`, sop-llm-dataset `b84e8b10`. Model in the review slot: `cd2d2f14…`, unchanged. The hidden sets were last run with the tools of `d5514e1` (03:36).

## Decisions of the owner, 04:15 and 04:45

These are his. The wording is a translation.

1. A tool may hold word lists when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine is the code outside the tools. It may work with pronouns and other generic words of the language. It may keep indexes and metadata for them in the world model.
3. No list of drawing words, or of any business domain, at the level of the virtual machine.
4. What belongs to the grammar of the language is generic and can be helped from the virtual machine. What belongs to the business domain is in the tool.
5. Which words of a request become placeholders in the vectors follows from rules over the syntax analysis of soplang-nlu, not from a list drawn from text.
6. Helping the neural model symbolically is fine while the number of rules and lists does not explode. Each case is thought through; the syntax analysis should help.

## What to do now, in this order

1. **Put back the two name rules taken out at 04:22** (`b6432ef`): the cut of a name hint and the refusal of a hint that is no name. The owner says that removal went too far. They are tool rules, and tool rules with lists are allowed. On the hidden sets they had won 2 cases and removed 2 unasked nodes and 2 unasked arrows, with nothing lost.
2. **Start no fit that uses the word list** of version 2.
3. **Version 5 is the encoder to go on with.** See the case below before its first fit.
4. **Then one fit with version 5.**

## One case for the owner to look at: what version 5 keeps visible

- Version 5 makes a word a placeholder where the reading puts it in a nominal group.
- The exception: a word the books of the editor already know stays visible. Arrow, box and the colour words are such words.
- Those words stay in the tool: `wireVMTools/diagram/editor-words.mjs`. The encoder holds no word. It receives the set.
- Your count: the form of a request decides its taught calls in 98.9 of 100 rows with this rule, 95.9 with the list of version 2, and 90.6 when the whole nominal is hidden.
- My view: this follows decisions 1 to 5. I told the owner so. He may still see it differently.

## Correction to my text of 04:25

I wrote that, if the policy cannot tell arrow from box, the cure could be "a book of the virtual machine". That was wrong. Drawing words do not go into the virtual machine (decision 3). Your count also shows my rule "hide the whole nominal" loses information: 90.6 against 98.9.

## Measured

| hidden sets, candidate | page model | tools of 02:18 | tools of 03:36 |
| --- | ---: | ---: | ---: |
| six sets of changes to a prepared drawing, 504 | 338 | 349 | 351 |
| empty drawing, 72: exact · nodes of 252 · arrows of 224 | 1 · 44 · 12 | 15 · 192 · 111 | 15 · 192 · 111 |
| nodes · arrows nobody asked for | 19 · 18 | 35 · 50 | 33 · 48 |

Lists in the tools today, to watch that they do not explode: parameter book 27 lists and 282 entries, lookup book 11 and 206, reference book 5 and 47, register book 3 and 75; 16 rule files.

Personal facts: no row of batch `repair112` calls a frame tool, of 183,762. The owner has not decided whether the page keeps storing personal facts. Build for neither way.

## Request

None.
