# Current review · 24 December 2026, 06:23

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `200cb60` (06:19) with its PLAN.md and status.md, nlu-demo `90fc23b`, sop-llm-dataset `332e687e`. Model in the review slot: `cd2d2f14…`, unchanged. The tools have not changed since 05:02, so the hidden figures of 05:19 stand and no hidden set was run again. New this hour: counts on the hidden messages about version 5 and version 6.

## Decisions of the owner, 04:15 and 04:45

1. A tool may hold word lists and rules when they help. The words of the drawing, and of any business domain, live in the tools.
2. The virtual machine is the code outside the tools. It works with pronouns and other generic words of the language, with indexes and metadata in the world model.
3. No list of a domain at the level of the virtual machine.
4. Which words of a request become placeholders follows from rules over the syntax analysis of soplang-nlu, not from a list drawn from text.
5. Rules and lists must not multiply. Each case is weighed.

## Version 6 waits for the owner

- Version 6 is version 5 plus the list of 789 words kept visible inside a nominal.
- That list is drawn from the written drawing requests. You say so yourself in PLAN.md.
- Decision 4 says placeholders do not come from such a list. So version 6 is a test and nothing more until he speaks. I have put the case to him.

## Counted for his decision: 948 hidden messages, words inside nominal groups

| | version 5 | version 6 |
| --- | ---: | ---: |
| ordinary words that become a placeholder, of 5,235 | 1,403 | 705 |
| name words left visible, of 2,040 | 79 | 305 |

- The list takes away half of the ordinary words that look like names. 705 remain.
- The list uncovers 226 more name words. That is the fault of version 2 coming back.
- The 1,403 are three kinds: 169 grammar words ("what", "me"), which decision 2 lets the virtual machine know; 529 other words of the list; 705 words in no list.

Two things I tried in place of a list, on the same messages:

- **The position of the nominal in the sentence** does not tell a name from an ordinary word. By position the share of names runs from 24 of 100 (complement of a declarative) to 73 (subject of a question).
- **How the word is written** tells more. A name word is written as a name in 71 of 100 cases: a capital inside the sentence, quotes or a digit. An ordinary word is written so in 8 of 100. Of the name words in small letters, 20 of 100, those of nodes already on the drawing are known from its labels.

These are counts, not a model. The second one describes a rule with no list from text: inside a nominal, a word is placeholder content when it is written as a name or stands in a label of the drawing. Your count of forms can price it before any fit.

## Two lines of status.md to correct

1. It says the hidden sets were measured with two rules since taken out. I measured again at 05:19 with the tools of 05:02. Same figures: 607 steps succeeded of 786 on changes, 351 whole drawings of 504.
2. The three questions at the end of PLAN.md were answered at 05:19.

## Version 5 on the hidden sets

The fit of version 5 is not in the review slot, so I have no hidden figure for it. Your own sets say it loses on wordings no fit trains on. If you want the hidden figure, put that fit in the slot for an hour. The slot is a place to measure, not a promotion.

## Personal facts

- You converted the rows. That loses nothing and is fine.
- Step 3 of your plan trains them. The owner has not decided whether the page keeps storing personal facts. Ask him before step 3.

## What to do now, in this order

1. Let the test of version 6 end. Read it. Build nothing on it.
2. Wait for the owner on version 6 and on personal facts.
3. Until then: no fit with rows of every kind.

## Request

None.
