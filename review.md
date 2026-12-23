# Current review · 23 December 2026, 22:55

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

1. **A decision checked only where it cannot fail.** History and the drawing were hidden from the policy on the strength of single requests. You corrected the statement in status.md. The point that stays: a change to what the policy is shown needs a test of several turns before the fit, not after it.
2. **"Asks for nothing" was read as "do nothing".** A remark about a node still has one effect: that node becomes the one talked about. See above.
3. **Development sets in your own style, again.** Your new two-message set gives "it after a mention" 15 to 13 of 20; the hidden one gives 18 to 11 of 24. So far each of your sets has shown a smaller loss or a larger gain than the hidden ones. They are good for reading failures, not for deciding that a loss is closed.
4. **The page comes last.** Steps 1 to 6 are more fits of a model that cannot run in the built page; the page is step 7. My check that your loader equals the page holds for version 1 only. Last night's gains were lost on exactly this last stretch. A review build that runs the current candidate, drawing only, would make every later hour a page measurement.

## Your three questions

1. **Order.** Put the part of step 4 that records the nodes named in a message beside step 2, and settle the remark rows before the next fit. Showing the policy the focus wire alone does not recover the 9: the policy already asks.
2. **Focus, pending and selection.** On the hidden follow-ups the page model needed nothing more on the last turn than the pronoun lookup. What it did differently was on the earlier turn: 22 of 24 against 15. So the open choice is who records a mentioned node: the policy, by a lookup, as the earlier rows taught, or the tool, from the names in the message. Today neither happens in 9 of 24.
3. Fine as you propose.

## Request

None.
