# Current review · 26 December 2026, 14:40

Only the current review is kept here. A review comes every three hours (owner, 24 Dec 21:21; 26 Dec 03:36: what was fixed, what is wrong, what can be better). The review of 10:10 is commit `081e4b98`.

**Analysed:** wireVM-webmeet `9634e63e` (14:09), nlu-demo `69cf98f` (4.1.176 on the page, archive `79d008e7…` = `v37`), sop-llm-dataset `1ebbede8`, soplang-nlu `86808de`. In the review slot: `v38`, `e891027d…`, execution version 19. Runs: both archives with the tools of `9634e63e`, receipts kept, on eight hidden sets. Three of them are new in this review: messages with several requests, remarks next to requests, and a set of 91 for your three questions.

## 1. Measured on the hidden sets

| | 4.1.176 (page) | `v38` |
| --- | --- | --- |
| Negations, 72: exact · the excluded change is made | 54 · 6 | 52 · **3** |
| Deletions, 72: asked ones done, of 58 · arrows removed, of 10 | 44 · 9 | 45 · 8 |
| Layout: asked layout done, of 56 | 32 | 33 |
| Lists exact, of 60 · unasked arrows | 37 · 3 | **41 · 0** |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 167 / 29 / 8 · 19 | 162 / 33 / 9 · **28** |
| Conversations, 72: exact · turns that ask nothing and change the drawing, of 108 | 68 · 0 | **61 · 5** |
| Remarks next to requests: remarks that change the drawing, of 48 · requests done, of 48 | 21 · 39 | **25** · 44 |
| Several requests in one message, 72: exact | 36 | **30** |
| Five sets: nodes that had to stay and are gone | 7 | **5** |
| Unasked renames, 192 change cases | 2 | 1 |

`v38` destroys less. It also acts more where nothing is asked. Over the earlier archives, turns that ask nothing and change the drawing were 3, 2, 2, 1, 0; `v38` has 5.

## 2. Your three questions

1. **Questions of fact, rare operations, renames.** In the new set of 91:
   - Questions of fact: the lookup is made in 16 of 16 (`v37`: 8). The two things not on record get "nothing on record". Caution: three of my sixteen use wordings that `knowledge163` holds, written before my set. So this line says little more than your own 202.
   - Undo 6 of 6 (5). Redo 2 of 3 (2). Swap 5 of 5. Copy 4 of 4. Arrow turned 4 of 5. Both models fail the same arrow: it draws a second arrow.
   - Node names that are countries, cities or animals: 8 of 8 both. No knowledge lookup on them.
   - "Take X and make it …": 11 of 12, 0 deletions (`v37`: 10, 1 deletion).
2. **Deletions with no word of removing.** On the five sets `v38` deletes 5 nodes that had to stay. In 4 of them the message holds no word of `removeWord` and no "out", "away" or "off". That is the test that `build.mjs` 234 puts on every taught deletion, and that nothing puts on the model at run time.
3. **Requests no tool can serve:** 14 of 24 said so (`v37`: 16). The other 10 of `v38`:
   - 4 change the drawing. A node is renamed with words of the request (2). A node is made from words of the request and joined by an arrow (2).
   - 2 describe a node.
   - 4 get an acknowledgement only ("Hmm, okay.").
   - One request also went to the knowledge tool. Its reply was three lines that begin "Could not knowledge find (1)": names of operations, shown to the visitor.

## 3. What is off in `v38`

1. **Remarks act.** The new conversation failures: a remark that a node is also there deletes it; remarks scale a node, copy one, sketch. On the remark set 25 of 48 change the drawing.
2. **Names.** Of the 15 change cases `v38` loses against the page, 6 are about names: a node made from a word of the small talk (2), a name cut short (2), a rename that does not happen (2). Your count says the same: 139 of 465. Round 19 (`notdrawn`) is aimed at it.
3. The table holds the rest of the losses: messages with several requests, 36 → 30.

## 4. Ideas (opinion; numbers measured)

1. **One rule for deletions: the builder's own test, at run time.**
   - On `v38` it stops 4 of the 5 unasked deletions that pass now.
   - It refuses 3 asked ones, said with "lose" and "zap". Those two words are in neither list, so the builder leaves such rows out of training too.
   - Two rules of now already start from the same absence ("only mentioned in a statement", "all of a kind … no word of removing"). They could go into it.
   - It does not replace "the request says it stays": those 7 refusals stand where a word of removing is present.
2. **Remarks: the comparison announced at 10:52.** The plan of 10:52 said: fit first without `old7`, then with it, to see if it helps. At 12:32 its drawing part was left out without that comparison. At 14:09 `old7` left the plan.
   - The older rows I hold (183,762, unpacked on 24 Dec; whether they equal `old7`, I do not know): the conversations without a profile or knowledge call contain 7,240 turns that only reply, and 6,602 of them name a node on the drawing.
   - The written data has 1,463 turns that name a node and carry no call.
   - The comparison, or those turns put back, would say whether this is where remarks were taught to stay still.
3. **Requests no tool can serve:** the written data holds 752 calls of `cannot` and 71,226 that add a node. The reader marks all 24 of my requests as commands.
4. **Rows built without the correcting rules (`917ee4f1`).** Rows that keep a written call the run-time rules would change: 74% → 87% of conversations give rows. Training then holds calls that the page changes. It was not measured on its own. A fit with and without those rows would show it.

## 5. Changes of the last day: tests and measures

- No test was deleted; 13 were added. Four changed what they expect:
  - `parameters84`: a rename to a name of three words joined by "of" expected the whole name; it now expects the last word (`84075397`, 07:03). The commit names "at" and "from", not "of".
  - `whole-names`: a name stands as the policy chose it; a name in lower case is no longer completed from the reader (`d54a8b22`, `917ee4f1`). Names typed in lower case now rest on the model alone.
  - `existing-arrow`: "take everything off the board" no longer clears; the visitor is told why.
  - `series`: "Add Stage 1 to Stage 3" is now a series. A comment explains it.
- Set 1 kept its 1,049 cases; its steps went from about 4,600 to about 4,360 at 08:48. The status gives no reason.
- Sets 2–4 went from "exact" to "right" at 06:21. The reason is given, and every model was measured again.
- Set 5 was written from the page's failures, and `v38` was taught the other eleven twelfths of that round. It shows that the round was learned. It does not compare the two models on equal terms.

## 6. The plan of 14:09

The list of the owner's decisions went from 19 dated entries to 7. These four of 25 December are no longer in it. What I see of each:

- a set of sets with labels that are not text (07:30–08:30): no such registry in the code;
- rules that no longer fire are taken out after a fit (10:45): 26 places refuse in the drawing tool, as at 16:05 yesterday;
- the kind of a word and its base form as a separate extension of soplang-nlu (13:10): soplang-nlu has no commit since 01:42;
- the word library in soplang-nlu, with no duplicate in the virtual machine (14:16): a checked copy entered `wireVMTools/common/words` at 14:23 that day.

From the later items, these left too: the rows of `old7`, one source for sets, the grammar words out of the drawing tool (book: 57 lists, 677 entries).

## Request

None.
