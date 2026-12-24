# Current review · 24 December 2026, 01:44

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `04a5e6b` (00:52) with its PLAN.md and status.md, nlu-demo `90fc23b`, sop-llm-dataset `61b6cc67`. Model in the review slot: `cd2d2f14…`, unchanged. Run this hour: every hidden drawing set on the loader path with the tools of `04a5e6b`; the site staged at the same commit on the 180 old cases (same drawing in all 180).

## Hidden sets: the same model, the tools of 23:45 and of now

| | page model | candidate, 23:45 | candidate, now |
| --- | ---: | ---: | ---: |
| "it" after a mention, 24 · remark then command, 24 | 18 · 19 | 11 · 15 | **18 · 19** |
| several turns, old 72 · fresh 72 | 61 · 59 | 51 · 60 | **58 · 64** |
| six sets of changes, 504 | 338 | 338 | **349** |
| empty drawing, 72: final drawing exact | 1 | 15 | 15 |
| nodes of 252 · arrows of 224 | 44 · 12 | 191 · 111 | 192 · 111 |
| nodes · arrows nobody asked for | 19 · 18 | 35 · 50 | **35 · 50** |
| remarks carried out, 48 · commands exact | 21 · 32 | 17 · 28 | 17 · 28 |

Your rule for "it" gives exactly what the prototype gave: eleven cases won, none lost. The repaired name rule moves one node. The unasked nodes and arrows on drawing from nothing have not moved; that is now the widest gap to your bar.

## Your four questions

1. **"The same for X".** None in 948 hidden messages; a property copied from another node ("same colour as X"): 2. My sets cannot weigh it. A new tool changes the menu of the model, which is the owner's decision; I have no measured reason to open it now.
2. **The size rule.** The hidden sets hold one message with a state and a direction and nine with a direction and a size word: too few to count. By the owner's rule of 22 December, a tool asks only on a real contradiction and believes the hint otherwise. "Too small, grow it" and "shrink it to tiny" contradict nothing. Change the rule; keep the test for cues that do oppose ("grow it to tiny"). The 978 rows come back.
3. **The list of version 3.** No name enters through the rule. What enters are everyday nouns of the earlier rows, and people use those as names. On the hidden texts, version 2 to 3: ordinary words outside the list 12.9 to 8.3 of 100; hidden names holding a list word 240 to 336 of 1,063; names made only of list words 30 to 64. On the empty-drawing set the candidate creates an asked node right 146 times of 185 when no word of its name is in the list and 28 of 40 when some word is; version 3 puts 32 more of those 228 names in the second group. It trades one error for the other.
4. **Earlier turns replayed as recorded.** Right for the drawing, not for the register. `asRecorded(true)` sets the host of version 1, so `conversationRegister` is off during the replay, and line 175 of encode.mjs asserts the recorded focus. `mentions` are kept; the rule for "it" (vm.mjs 252) is not applied. A row that follows a turn which only named one node starts in training from the recorded focus and on the page from the named node. Count the rows where the two differ before fit 4.

## Mistakes of approach, as I see them

1. **Fit 4 is planned with up to four changes**: the list of version 3, rows of every kind, and the register rows and word dropout if their tests pass. The first two "go together" for Knowledge and profile, but the list alone can be tried on the drawing rows of the candidate, one change, and point 3 above says it is not neutral for names.
2. **The widest hidden gap gets only a neural test.** For unasked nodes the plan is word dropout. Your own count: of 100, 23 are a name with extra words and 19 a piece of a name, which is the extent of a name, and 18 are changed by a tool. Sixty of 100 have a handle in the tools, where the owner wants the rules first. The unasked arrows, 100 between asked nodes, have no step in the plan.
3. **Labels on the drawing as names was never tested alone.** It was dropped together with the list of 9,230 words, two changes in one trial. Alone, on the list of 789 or 1,159, it is the one device that covers a name made of list words when the node already exists.
4. **Fits 2 and 3 answer for rows known to be damaged.** As comparisons they are fair; a gain there still has to be shown once on clean rows before it enters a model for the page.

## Request

None.
