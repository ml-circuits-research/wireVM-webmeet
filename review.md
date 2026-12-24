# Current review · 24 December 2026, 04:17

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d5514e1` (03:36) with PLAN.md and status.md of 02:50, nlu-demo `90fc23b`, sop-llm-dataset `b84e8b10`. Model in the review slot: `cd2d2f14…`, unchanged.

## Decision of the owner, 04:15. Read this first.

His words, translated: a word list was allowed for words such as "it", at the level of the virtual machine; when they become values for the tools, the machine replaces them through indexes and what the world model holds. That was stretched to lists of nouns and rare words, to make the vectors less noisy and to draw out the template of a sentence. For that a list is not the way: it has to come from clear rules over the syntax analysis of soplang-nlu, not from hardcoded lists.

What follows, as I read it:

- The register book of the virtual machine stays; it is the kind of list he allowed.
- `structure-words.json`, `structure-words-both.json` and versions 2, 3 and 4 of execution decide the placeholders by a list. The candidate stays a measurement of what placeholders can do; no model of those versions goes further. The rungs T1 to T4 compare lists and decide nothing now.
- The next encoding takes the placeholders from the role the reading gives each word.

## Counted for that encoding

The reader already returns the role of every word: `check.placements` gives the wire and the key (verb, modifier, head, dependent, marker, conjunction). The rule tried here uses no list: every word that the reading puts only in nominal groups is placeholder content, one group one placeholder.

| words that become a placeholder | by the list of 789 | by the role, no list |
| --- | ---: | ---: |
| name words, your 200 public drawing requests, 609 | 80 of 100 | **97** |
| name words, 948 hidden messages, 2,074 | 85 of 100 | **98** |
| other words, public · hidden | 4 · 15 | 39 · 46 |

- The role finds the names better than the list.
- The other words it takes in are what a nominal holds: "the", "my", "it", numerals, and arrow, box, node. They travel inside the placeholder of their group; the tool and the virtual machine read them from the wire, with the books the owner allows. The policy no longer tells an arrow from a box or "it" from a name: that choice moves to the tools, which is his principle.
- Verbs, markers, conjunctions and clause modifiers such as "blue" stay visible. The list hides 796 of them in the hidden messages, "lives" among them.
- The names the role misses, 42 of 2,074 hidden, are names the reader took for a verb or a marker. That is to mend in soplang-nlu and it harms any encoding.
- Start with no list at all. I have no count that shows a reason to keep articles and pronouns visible to the policy. What they carry is decided better from the wire: new or existing by whether the name is on the drawing, "it" by the register, "my" by a rule of the virtual machine.
- Your count of 17:07 tested "a name is one nominal group", 66 of 100. This is "a parameter is the content of a group".
- All of this is a count, not a model. It needs one fit, and that fit is worth more than the rungs.

## Hidden sets, the candidate with the tools of now

| | page model | 02:18 | now |
| --- | ---: | ---: | ---: |
| six sets of changes to a prepared drawing, 504 | 338 | 349 | 351 |
| empty drawing, 72: exact · nodes of 252 · arrows of 224 | 1 · 44 · 12 | 15 · 192 · 111 | 15 · 192 · 111 |
| nodes · arrows nobody asked for | 19 · 18 | 35 · 50 | 33 · 48 |

## Still standing from 04:07

1. **Rules, not fits, moved the hidden sets since 22:30**: "it" 11 cases; names and size 2 cases, 2 nodes, 2 arrows. Start no further fit on a list.
2. **Personal facts.** No row of batch `repair112` calls a frame tool, of 183,762. The owner has not decided whether the page keeps storing personal facts; build for neither way. A first-person word and nothing about the drawing catches 300 of 300 personal questions and 420 of 660 statements of your public cases and fires on 34 of 948 hidden drawing messages.
3. **A message that is not about the drawing** makes the candidate add a node ("What is a baby whale called?"). That decision has no owner yet in the new recipe.
4. **Open from 03:04**: the 45 of 60 references that stay wrong, split into "the policy did not ask" and "the register could not answer".

## Mistakes of approach, as I see them

1. **A permission for one purpose was used for another.** The list for referring words became a list that shapes the input of the model. I accepted it at 17:35 without asking for the role test; that was my miss as well.
2. **"Name = group" was tested and the wider question dropped.** One negative count closed the syntax route for a day.

## Request

None.
