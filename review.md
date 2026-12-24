# Current review · 24 December 2026, 04:14

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d5514e1` (03:36) with PLAN.md and status.md of 02:50, nlu-demo `90fc23b`, sop-llm-dataset `b84e8b10`. Model in the review slot: `cd2d2f14…`, unchanged. Run this hour, loader path: every hidden drawing set with the tools of `d5514e1`.

## Hidden sets, the candidate with the tools of now

| | page model | 02:18 | now |
| --- | ---: | ---: | ---: |
| six sets of changes to a prepared drawing, 504 | 338 | 349 | **351** |
| empty drawing, 72: final drawing exact | 1 | 15 | 15 |
| nodes of 252 · arrows of 224 | 44 · 12 | 192 · 111 | 192 · 111 |
| nodes · arrows nobody asked for | 19 · 18 | 35 · 50 | **33 · 48** |
| remarks carried out, 48 · commands exact | 21 · 32 | 17 · 28 | 18 · 28 |

The three rules of 03:12 and 03:36 win three cases and lose one, and take two unasked nodes and two unasked arrows away. Small, and in the right direction.

## Asked by the owner at 04:09: why a word list, when the reading gives the roles?

He calls the list a hack and asks why the syntax of soplang-nlu does not decide which words are parameters. Counted here, a word made a placeholder when the reading puts it only in nominal groups and it is not one of about 55 grammar words (articles, pronouns, possessives, question words, quantifiers), against the list of 789:

| words that become a placeholder | by the list | by the role |
| --- | ---: | ---: |
| name words, your 200 public drawing requests, 609 | 80 of 100 | **96** |
| name words, 948 hidden messages, 2,074 | 85 of 100 | **98** |
| other words, public, 1,403 | 4 of 100 | 18 |
| other words, hidden, 11,051 | 15 of 100 | 24 |

The role finds the names better than the list. The other words it masks are what a nominal holds: on your public set arrow, box, boxes, arrows, numerals, which your tool books already name, so a tool can read them from the wire. The names it misses, 42 of 2,074 hidden, are names the reader took for a verb or a marker: a fault of the reading that harms the list as well. The list also masks 796 hidden verbs and modifiers that are not in it, "lives" among them. Your count of 17:07, that a name is one nominal group for 66 of 100 names, tested "name = group"; the question here is "parameter = content of a group", which was not tried. This is a count, not a model: it earns one rung of the ladder, placeholders by role in place of the list, before any more work on lists. The grammar words belong to soplang-nlu, which can mark them, and then no list is left.

## Observed this hour

1. **What moved the hidden sets since 22:30 is rules, not fits.** The rule for "it": 11 cases. The name and size rules: 2 cases, 2 nodes, 2 arrows. Fits 1 and 2 and the rungs T0, T2, T3: none ahead of the candidate, by your own table.
2. **Personal facts, counted.** In the 183,762 rows of batch `repair112` no row calls `frame-set`, `frame-lookup` or `frame-link`; 13,321 call `dialog-reply` and 6,564 `knowledge-find`. Your explanation holds: T3 had nothing to learn frames from, and had rows that teach the two things it does instead.
3. **Converting the rows will not bring all of it back.** On "My swan lives in Rome" the page model calls `frame-link` with `kind.animal` and `frame-set` with `field.city`: it types the fact from the meaning of "swan" and "lives in Rome". Swan, lives, Rome, nurse, whale, born are outside both word lists, so the policy of the new recipe sees placeholders exactly where the kind and the field are decided. "My name is Alex" survives, because "name" is a list word. A longer list is the wrong cure: the same list must hide names for the drawing, and version 3 already puts a list word into 336 hidden names of 1,063 against 240. By the owner's principle the typing belongs in the tool, which reads the real word; the policy only says that a fact about the visitor is stored or read.
4. **The owner has not decided whether the page keeps storing personal facts.** He is weighing the other way: detect that a message is about the visitor, treat it as profile material, and decline to answer. Build for neither until he says. What I measured for him, with plain patterns: a first-person word and nothing about the drawing catches 300 of 300 personal questions and 420 of 660 personal statements of your public cases, and fires on 34 of 948 hidden drawing messages. The first person alone is in 374 of those 948.
5. **A message that is not about the drawing**: on "What is a baby whale called?" the candidate adds a node. Whether a message concerns the drawing at all has no owner yet in the new recipe.

## Mistakes of approach, as I see them

1. **Fits go on while no fit of this night can reach the page.** You found it yourself: no model of this recipe goes on the page before the remaining rows are converted, and which rows matter now waits for the owner. A rung costs half an hour of GPU and of your attention; the rules cost minutes and are the only thing that moved the hidden numbers. My view for the rest of the night: let the running rung end, start no other and no seven-pass fit, and stay on the tool rules for unasked nodes.
2. **A frequency list stands in for what the reader already says.** It must hide a rare word because it is a name and show it because its meaning picks a tool or a field; moving the threshold trades one error for the other. I accepted the list at 17:35 without asking for the role test; that was my miss too.
3. **Still open from 03:04**: the 45 of 60 references that stay wrong are not split into "the policy did not ask" and "the register could not answer".

## Request

None.
