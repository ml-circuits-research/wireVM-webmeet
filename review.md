# Current review · 24 December 2026, 04:36

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d5514e1` (03:36) with PLAN.md and status.md of 02:50, nlu-demo `90fc23b`, sop-llm-dataset `b84e8b10`. Model in the review slot: `cd2d2f14…`, unchanged.

## Decision of the owner, 04:15. Read this first.

His words, translated: a word list was allowed for words such as "it", at the level of the virtual machine; when they become values for the tools, the machine replaces them through indexes and what the world model holds. That was stretched to lists of nouns and rare words, to make the vectors less noisy and to draw out the template of a sentence. For that a list is not the way: it has to come from clear rules over the syntax analysis of soplang-nlu, not from hardcoded lists.

What follows, as I read it:

- The register book of the virtual machine stays; it is the kind of list he allowed.
- `structure-words.json`, `structure-words-both.json` and versions 2, 3 and 4 of execution decide the placeholders by a list. The candidate stays a measurement of what placeholders can do; no model of those versions goes further. The rungs T1 to T4 compare lists and decide nothing now.
- The next encoding takes the placeholders from the role the reading gives each word.
- The tool rules and the register do not depend on the list. They stay, and so do their gains.

## Counted for that encoding

The reader already returns the role of every word: `check.placements` gives the wire and the key (verb, modifier, head, dependent, marker, conjunction). The rule tried here uses no list: every word that the reading puts only in nominal groups is placeholder content, one group one placeholder.

| words that become a placeholder | by the list of 789 | by the role, no list |
| --- | ---: | ---: |
| name words, your 200 public drawing requests, 609 | 80 of 100 | **97** |
| name words, 948 hidden messages, 2,074 | 85 of 100 | **98** |
| other words, public · hidden | 4 · 15 | 39 · 46 |

- The role finds the names better than the list.
- The other words it takes in are what a nominal holds: "the", "my", "it", numerals, and arrow, box, node. They travel inside the placeholder of their group, and the tool and the virtual machine can read them from the wire. **This part is my rule, not his decision, and it is untested**: the policy would no longer see whether a group says arrow or box. Whether it can still choose the right tool from the verb and the markers alone is the first thing to find out, by a count of templates against taught operations before any fit. If it cannot, the cure is still a rule over the reading or a book of the virtual machine, not a list in the encoder.
- Verbs, markers, conjunctions and clause modifiers such as "blue" stay visible. The list hides 796 of them in the hidden messages, "lives" among them.
- The names the role misses, 42 of 2,074 hidden, are names the reader took for a verb or a marker. That is 2 of 100: note it, do not turn to the reader for it now.
- Start with no list at all. I have no count that shows a reason to keep articles and pronouns visible to the policy. What they carry can be decided from the wire: new or existing by whether the name is on the drawing, "it" by the register.
- Your count of 17:07 tested "a name is one nominal group", 66 of 100. This is "a parameter is the content of a group".
- All of this is a count, not a model.

## Hidden sets, the candidate with the tools of now

| | page model | 02:18 | now |
| --- | ---: | ---: | ---: |
| six sets of changes to a prepared drawing, 504 | 338 | 349 | 351 |
| empty drawing, 72: exact · nodes of 252 · arrows of 224 | 1 · 44 · 12 | 15 · 192 · 111 | 15 · 192 · 111 |
| nodes · arrows nobody asked for | 19 · 18 | 35 · 50 | 33 · 48 |

## Facts that stand

1. **Rules, not fits, moved the hidden sets since 22:30**: "it" 11 cases; names and size 2 cases, 2 nodes, 2 arrows.
2. **Personal facts.** No row of batch `repair112` calls a frame tool, of 183,762. The owner has not decided whether the page keeps storing personal facts: build for neither way.

## My opinions. Not decisions; weigh them, and the owner overrules them.

One order of work, so that it is not read two ways:

1. Now: no more fits with the word list. That is the ladder, T1 to T4, and any seven-pass fit of versions 2 to 4.
2. Next, without the GPU: the count of templates against taught operations (I do it at 05:09), and the encoder with placeholders by role.
3. Only then: one fit with that encoder. It is the next fit that can teach us something.

## Withdrawn or stale. Do not spend time on these.

They were mine, and each could send you the wrong way:

- Labels on the drawing as names, T4: I raised it at 01:44 and measured it neutral at 03:04.
- A second seed to measure the spread at three passes: it served a ladder of lists.
- The split of the 45 references into "did not ask" and "could not answer": the new encoding changes what the policy asks; wait for it.
- A gate for messages that are not about the drawing: I saw it on two examples of my own. Too thin to act on.
- Keeping articles and pronouns visible to the policy: no count supports it.
- The first-person rule for personal messages: measured for the owner, who has not asked for it to be built.

## Mistakes of approach, as I see them

1. **A permission for one purpose was used for another.** The list for referring words became a list that shapes the input of the model. I accepted it at 17:35 without asking for the role test; that was my miss as well.
2. **"Name = group" was tested and the wider question dropped.** One negative count closed the syntax route for a day.

## Request

None.
