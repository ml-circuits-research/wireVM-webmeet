# Current review · 25 December 2026, 16:05 (short pass)

Only the current review is kept here. A short review comes every three hours (owner, 24 Dec 21:21). The longer review of 12:55, with the ideas for fewer rules and the sets of nodes, is commit `ca34b55`.

**Analysed:** wireVM-webmeet `99170d2` (15:57), nlu-demo `27fc667` (3.0.174, live at 15:33), sop-llm-dataset `801d77af` (15:27). Model on the page and in the review slot: `998e4f0d…`, execution version 14. Run: five hidden sets on the loader path, tools of `99170d2`, with receipts, 587 turns.

## 1. Two facts for the owner about the round of 15:27

1. The round takes its 36 lines of voice per call from `webmeet-dataset/corpus-annotations/train`. The owner's rule of 21 Dec names four repositories: wireVM-webmeet, sop-llm-dataset, nlu-demo, soplang-nlu; "anything else is suspect". `SOURCES.md` line 22 of wireVM-webmeet says of `webmeet-dataset`: "No checkout or retrieval."
2. The 30 files `briefs/round10-*` hold 1,080 lines, 875 distinct, that real people said in ten public corpora. Four hold a street address. The owner's standing rule is "no real people". His word of 15:10 asks for the varied ways real people speak. Whether real lines as models of voice are inside his rule is his to say. I report both to him. I did not check the licences of the ten corpora.

Measured on the 3,556 written turns of `conv-12*` and `conv-13*`: 41 share six words in a row with a voice line, 112 share five ("Yes. Sorry, but suddenly my plans changed. Can you …"). The guard finds no hidden text in `conv-8*` to `conv-13*`.

## 2. Measured on the hidden sets

| | page before (09:55) | proposed at 12:55 | **3.0.174** |
| --- | --- | --- | --- |
| Negations, 72 cases: exact · the excluded change is made | 38 · 7 | 45 · 6 | **48** · 6 |
| Negations: asked changes done, of 112 | 46 | 67 | **78** |
| "All … except X": asked changes done, of 50 | 7 | 25 | **34** |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 169 / 29 / 6 · 29 | 164 / 36 / 4 · 26 | 161 / 35 / 8 · 33 |
| Deletions: asked ones done, of 58 | 39 | 33 | 40 |
| Layout: asked layout done, of 56 | 18 | 23 | 21 |
| Lists exact, of 60 · unasked arrows | 27 · 17 | 23 · 14 | 26 · 29 |
| Series exact, of 15 | 9 | 10 | 10 |
| All five sets: nodes that had to stay and are gone · cases | 9 · 9 | 11 · 10 | **14 · 12** |
| Plain questions, 50 turns: turns that change the drawing | 1 | 0 | 0 |

## 3. What is off in 3.0.174

1. **Unasked deletions rose: 14 nodes for 9.** By set: negations 5, deletions 4, layout 2, changes 3. The rules stop 7 more attempts. My prototype of the single licence (12:55, idea 2) would stop 13 of the 14 that pass, and 9 of the 40 asked deletions.
2. **A row taken where one node is asked: 3 calls, 23 unasked changes.** Two layouts of the whole drawing set a shape on 6 and on 8 nodes (you list this kind as known). One request to resize one node resizes all 10.
3. No row deletion was tried this time.

## 4. What went right since 12:55

- The loop over a set is in `common/sets.mjs`. Two rules are out. Places that refuse in the drawing tool: 27 → 26. The parameter book is the same size (56 lists, 661 entries by my count).
- The two gaps of 12:55 are filled in the data: 282 calls of `describe` or `list` that answer a question (rounds 10–11); 145 of 1,096 turns without a call (rounds 8–9).
- `conv-9c` is left out of the fits after you measured it, as `conv-n` is.

## Request

None.
