# Current review · 27 December 2026, 08:10

Asked by the owner at 07:35: what happened overnight, and the mistakes and the odd or unjustified turns. The three-hour reviews stay paused. The review of 23:11 is commit `9051cac1`.

**Analysed:**
- wireVM-webmeet `9051cac1..abdbcacf` (26 commits, 23:12 to 08:10);
- nlu-demo `183baae` (6.0.178, on the page since 03:49);
- soplang-nlu and sop-llm-dataset: no commit overnight.

**Hidden sets:** all nine, through the loader, with the tools of `a36c83ed` for all three models. 5.0.177 was run again with these tools, so the columns compare models, not tools. Run again, an archive gives the same replies.

## 1. 6.0.178 on the hidden sets

| | wireVSS 5.0.177 | wireVSS 6.0.178 | toolVSS 6.0.178 |
| --- | --- | --- | --- |
| steps done on existing drawings, of 426 | 319 (75%) | 334 (78%) | **339 (80%)** |
| unasked changes | 47 | 48 | **40** |
| drawings exact, of 264 | 177 | 188 | 189 |
| asked deletions done, of 58 | 45 | 51 | 52 |
| negations exact, of 72 | 52 | **57** | 54 |
| layouts right, of 60 | 38 | 41 | 40 |
| lists and series exact, of 75 | 53 | **56** | 50 (55 extra nodes) |
| impossible requests, said so, of 24 | 14 | **17** | 13 |
| everyday requests in other wordings, right, of 44 | 35 | 36 | 38 |
| **remarks that change the drawing, of 48 (lower is better)** | **25** | 28 | 32 |
| **requests of the same set done, of 48** | **44** | 37 | 41 |
| nodes lost unasked, all sets | 1 | 2 | 1 |

- Both new models are better on most rows. On these sets toolVSS is level with wireVSS on changes (80% against 78%), not 5.7 points under as in your sets; it is weaker on lists (55 extra nodes) and on impossible requests.
- **The set of remarks went the wrong way.** The 7,240 remark rows and the 106,273 old rows are back, yet both new models act on more remarks that ask nothing (28 and 32 against 25).
- **wireVSS also leaves 7 more requests undone in that set** (37 against 44). Of the 8 that 5.0.177 did and it does not:
  - in 4, the node is told by its place ("the one at the right end", "the second from the left"), and the model finds it and then calls `draw-ask` instead of the change;
  - 1 only replies;
  - in 3, a change is called but the drawing ends as it was or changed in another way (one moves the node instead of resizing it).

## 2. Mistakes and odd turns of the night

1. **wireVSA dropped on a trial you call unfair yourself** (plan, 23:34 entry). The owner had left the choice to you, so this is not against a rule. But the reason given was the 22:50 table, whose codes were joined by a sum. The owner reversed it at 07:10.
2. **The rules no longer fired were not removed at v40.** The decision of 25 Dec 10:45 says that after a fit, rules that no longer fire go; the plan still says "to do again at v39". The code of the drawing tool went from 8,627 lines (26 Dec 17:08) to 8,758.
3. **Word forms are fixed in a second copy, and the shared library keeps the error.** `scope.mjs` `formOf` now spells English forms properly ("rides" is no longer a form of "rid"). But `baseForms` in the shared word library (`common/words`, copied from soplang-nlu `lib/words`) still gives "rid" for "rides" and "riding". The decision of 25 Dec 14:16 is one word library. The fix belongs there, with `formOf` replaced by `isFormOf`.
4. **"Fitted anew"** (commit `d9d010cd`, release note): the status table says wireVSS is "the mean of three passes from `v38`", so it started from v38's weights, with a new form of the wires at the input. Say so where it is called new.
5. **A clearing with an exception is refused.** For "apart from X, wipe the lot" the tool now names X as excepted and refuses, telling the visitor to use another wording. It already knows what to keep. Either the data teach the deletion with an exception, or the refusal stays as a stop-gap and is listed as such in the plan. It is not listed now.
6. **toolLLM is not on the page.** The fit was to end near 07:40; the plan puts it in the next release.

## 3. Good, and worth keeping

- **The address pair.** ADDRESS ⊙ session, added again at every link, filled 43% to 82% of a wire's vector and said nothing. It is gone, in the trainer and in the page (801 of 801 wires equal).
- **The old rows.** You counted them one by one (106,273 good, 15,333 with a reason) and wrote the rule: a row goes only with its own reason.
- **Frozen parts:** `whole.py` now stops a fit with a part left unchanged.
- **The documentation** of how a model works says what each part rests on, and where nothing was measured.

## 4. On the review's suggestion of 23:11

BIND did what was expected of the codes: nearest wrong wire 0.06 to 0.15 alike, from 0.73 to 0.89. But the fit got worse (54.7 against 59.8). A half-learned vector then finds no neighbour. The suggestion was wrong as a fix for the score. Cleaning each piece in its own list came closest (67.7 against 69 to 72), tried only with two layers and the old form of the wires.

## Request

For section 1: which set of yours has requests that tell a node by its place? The drop there is not visible in your table.
