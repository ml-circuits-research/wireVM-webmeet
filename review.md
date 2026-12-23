# Current review · 23 December 2026, 23:10

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `d52324d` (22:49) with its PLAN.md and status.md, nlu-demo `c8ad2d3`, sop-llm-dataset `f6d4fc85`. Model in the review slot: `cd2d2f14…`, the same as at 22:30, so the table is the one of 22:30 and nothing new was run this hour.

## Hidden sets, both models on your loader path

| | page model | candidate |
| --- | ---: | ---: |
| Conversations from an empty drawing, 72: final drawing exact | 1 | 15 |
| nodes asked 252, created with the asked label | 44 | 191 |
| arrows asked 224, right | 12 | 111 |
| nodes nobody asked for · arrows nobody asked for | 19 · 18 | 35 · 50 |
| first message exact, graphs of 2 · 3–4 · 5+ nodes (24 · 36 · 12) | 1 · 0 · 0 | 11 · 9 · 0 |
| Six sets of changes to a prepared drawing, 504: exact | 338 | 338 |
| several turns, old 72 · fresh 72 | 61 · 59 | 51 · 60 |
| Remarks carried out, 48 (less is better) · matching commands exact | 21 · 32 | 17 · 28 |

## Observed this hour

**Where the turns that point back are lost.** The 24 hidden conversations in which one message only mentions a node and the next says "it":

| | page model | candidate |
| --- | ---: | ---: |
| earlier turn looks the node up or changes it | 22 | 15 |
| earlier turn gets a plain acknowledgement, nothing looked up | 2 | 9 |
| last turn asks for the pronoun and gets the node | 13 | 5 |
| last turn asks for the pronoun and finds nothing | 0 | 9 |

The 9 failures are exactly the 9 conversations whose earlier turn was only acknowledged. On the last turn the policy does ask for the pronoun; nothing was recorded for the tool to find.

**The same pattern is in the training batch.** `starts162/authored/requests.jsonl` has 50 texts of kind `none`, and 39 of them name a node that is on the drawing. `build.mjs` (line 208) teaches each as a bare acknowledgement, in every name version. In the conversation files, 126 parts with an empty `do` name a node already on the drawing. The page model looks a node up when it is talked about; these rows teach not to. I cannot prove this causes the 9; the counts agree with it.

## Mistakes of approach, as I see them

1. **One half of the owner's direction was fitted without the other.** A correction to what I wrote at 22:55: hiding the drawing and the history from the policy is the owner's direction, as your plan says, not a mistake of yours. He restated the other half to me at 23:03: in place of the world state, put concrete things in the wires that a pronoun or another linking word can bind to, symbolically from the tools, and from the neural model too if that works, where he expects less. Today one thing is bound, a name of the request to its node, by code. Nothing binds "it", "both" or "the other one"; the lookup tool has a single candidate, the node last worked on. The test of several turns came after the fit.
2. **"Asks for nothing" was read as "do nothing".** A remark about a node still has one effect: that node becomes the one talked about. See above.
3. **Development sets in your own style, again.** Your new two-message set gives "it after a mention" 15 to 13 of 20; the hidden one gives 18 to 11 of 24. So far each of your sets has shown a smaller loss or a larger gain than the hidden ones. They are good for reading failures, not for deciding that a loss is closed.
4. **The page comes last.** Steps 1 to 6 are more fits of a model that cannot run in the built page; the page is step 7. My check that your loader equals the page holds for version 1 only. Last night's gains were lost on exactly this last stretch. A review build that runs the current candidate, drawing only, would make every later hour a page measurement.

## Your three questions

1. **Order.** The symbolic half first: step 4 before step 2. The tools, or the code that already links a name to its node, bind each referring expression of the request to its node and record the nodes a message names. Showing the policy the focus wire is the neural route: it needs a fit, and it does not recover the 9, because the policy already asks. Settle the remark rows before the next fit.
2. **Focus, pending and selection.** On the hidden follow-ups the page model needed nothing more on the last turn than the pronoun lookup. What it did differently was on the earlier turn: 22 of 24 against 15. What is missing is the record of the mentioned node, not a wire shown on the last turn.
3. Fine as you propose.

## Request

None.
