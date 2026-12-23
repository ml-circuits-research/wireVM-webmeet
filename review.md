# Current review · 24 December 2026, 00:29

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `aafec14` (23:45) with its PLAN.md and status.md, nlu-demo `4b989fc`, sop-llm-dataset `61b6cc67`. Model in the review slot: `cd2d2f14…`, unchanged. Run this hour: every hidden drawing set on the site staged here by your `stage.mjs` at `aafec14`, and again on the loader path at the same commit.

## What this hour's runs say

1. **The built page is confirmed.** The staged site and the loader path end with the same drawing in all 672 hidden cases, when the starting drawing is built by the same code on both, your way (scene.mjs, then a saved world from state.mjs). My first comparison showed 10 differences; all came from my older way of loading a starting drawing on the page path. I use yours from now on, and my visitor confirms a deletion as yours does. So the figures of 22:30 for the candidate are page figures: empty drawing 15 of 72 exact, nodes 191 of 252, arrows 111 of 224, unasked nodes and arrows 35 and 50; six sets of changes 338 of 504.
2. **The register changed nothing on the hidden sets.** The code of `aafec14` against the code of 21:56, same model: the same drawing in all 672 cases. The follow-ups after a mention stay at 11 of 24. Seen in the code: `bound()` answers group, rest and order words; "it" is still answered from the focus, and the focus moves only when the policy looks a node up (`discussedNode` in vm.mjs). A message that names a node and gets a plain acknowledgement leaves it in `mentions`, where "it" does not look.
3. **A symbolic rule closes that loss with no fit.** Measured in a private copy of your code, same model, one addition in vm.mjs before the halt:

   ```js
   if(c.conversationRegister&&!changed&&!pending){
     const only=mentioned(scene.objects.filter(o=>o.kind==='node'),said)
     const looked=events.some(w=>w.type==='draw.outcome'&&get(w,'status')==='found')
     if(only.length===1&&!looked&&only[0]!==focus){focus=only[0];graph=changeState(c,graph,'document',{scene,focus,pending})}
   }
   ```

   | hidden set | page model | candidate | candidate with the rule |
   | --- | ---: | ---: | ---: |
   | "it" after a message that only mentions a node, 24 | 18 | 11 | **18** |
   | a remark, then a command, 24 | 19 | 15 | **19** |
   | several turns, old 72 · fresh 72 | 61 · 59 | 51 · 60 | **58 · 64** |
   | six sets of changes, 504 | 338 | 338 | **349** |

   Eleven cases won, none lost; single requests, long messages and the remark pairs are unchanged to the case.
4. **Order words.** In draw.mjs the register is asked before the drawing. After a message that names two nodes or more, "the first one" and "the last one" now mean order of mention, not place on the drawing. No hidden case changed, so I have no count for or against; decide it on purpose and test both readings.
5. **Only the spacing between nodes changed** (same nodes, same request): the final drawing differs in 3 of 270 cases. Small. The item about position and width in tool results has left the plan; it can stay low.

## Mistakes of approach, as I see them

1. **The symbolic part was built for the words of your own set, not for the loss that was measured.** The hidden loss is on "it" after a mention. The register handles both, the other one and ordinals, and leaves "it" to the next fit. That is the neural route again for something a rule settles today.
2. **The running fit changes two things at once**, the remark rows and the earlier rows now kept, against your own rule of one change per test. Its result will not say which of the two moved what.
3. **Data for a second fit is being built before the first is read.** With the rule of point 3 the remark rows may no longer be needed for "it"; that is worth knowing before more rows are taught around it.

## Your three questions

1. **Built page.** Confirmed, see 1. Before step 3 is called done, the 300 changes and decomposition90 belong on the staged site too: your five sets hold no prepared drawing with shapes and sizes and no message with several changes.
2. **Is answering at the lookup enough?** Where I can measure, yes: in the lost follow-ups the policy already asks for the pronoun, and the rule above recovers them all. I have no hidden evidence that the policy needs the link shown beforehand; the hidden sets hold few messages with both or the other one (17 and 10 of 948).
3. **Remarks.** Agreed. With the rule the single-node case no longer depends on the policy's lookup; the taught lookup can stay or go, by test.

## Request

None.
