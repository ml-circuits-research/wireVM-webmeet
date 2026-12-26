# Current review · 26 December 2026, 03:45

Only the current review is kept here. A review comes every three hours (owner, 24 Dec 21:21; resumed by his word of 26 Dec 03:36, after a gap since 16:05). He asked for: what was fixed in data, tools and the virtual machine; what is wrong or can be better; and the list of words made before a fit, why it is a static file and not a step of the build.

**Analysed:** wireVM-webmeet `85fc288` (03:31), nlu-demo `b19a434` (3.0.174 still on the page), sop-llm-dataset `08eb6c81`. In the review slot: `41ff529d…`, the first pass of `runs/v34`, execution version 16. Run: five hidden sets on the loader path, tools of `85fc288`, with receipts, 587 turns.

## 1. Measured on the hidden sets

| | 3.0.174 (page) | slot, `v34` pass 1 |
| --- | --- | --- |
| Negations, 72 cases: exact · the excluded change is made | 48 · 6 | **53** · 5 |
| Negations: asked changes done, of 112 | 78 | **87** |
| "All … except X": asked changes done, of 50 | 34 | **42** |
| Deletions: asked ones done, of 58 · arrows removed on request, of 10 | 40 · 2 | **44 · 9** |
| Layout: asked layout done, of 56 | 21 | **29** |
| Lists exact, of 60 · unasked arrows | 26 · 29 | **30 · 4** |
| Series exact, of 15 | 10 | 11 |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 161 / 35 / 8 · 33 | 158 / 34 / 12 · 27 |
| A row taken where nobody asked: calls · unasked changes | 3 · 23 | 1 · 12 |
| All five sets: nodes that had to stay and are gone · cases | 14 · 12 | 13 · **7** |

## 2. Wrong in the slot model

1. **One message clears the whole drawing.** The message asks to remove one node, named by its colour. The model calls `draw-clear`; 8 nodes go, 7 of them unasked; the reply is "I cleared the drawing." The rule lets it pass because the message holds "off": `clearWord` ends in `"over","off"` and `parameters/index.mjs` 152 tests every word of the message. `ce1a23e` (01:19) widened that test to every form. The model called `draw-clear` in 3 hidden turns (0 with 3.0.174); the rule refused the other 2. This is idea 1 of 12:55: read the clearing word as the verb of a clause or its particle, not anywhere.
2. Steps done wrong on the change set: 12 for 8.

## 3. The lists of words the policy is shown

Read in the code and measured:

1. There are two lists. `structure-words*.json` comes from the data by a count (`words.py`). `visible-words*.json` comes from the books of the tools (`visible-words.mjs`). Both are files written by hand-run commands, and `editor-execution.mjs` pins their hashes per version.
2. Versions 6 to 16 all pin the list of 23 December (`6c7a7959…`). Eleven versions in three days kept it, while the data grew from a few thousand requests to 53,010. Version 17 renews the list from the data and keeps the list from the books as it stood on 25 December (`visible-words-12.json`).
3. `npm run audit` checks the generated books (`lookup-book.mjs --check`) and the copy of the word library (`words.mjs --check`). It checks neither list. `visible-words.mjs` without arguments reports the drift, and nothing calls it. `words.py` has no check.
4. The drift today: the books of the tools hold 953 words. **110 of them are hidden from the policy under versions 12 to 16**, which is the page: "clear", "erase", "wipe", "reset", "grid", "spiral", "pyramid", "zigzag", "horizontal", "vertical", "stack", "seven", "eleven", "twelve", "twenty", "excluding", "besides", "unless", "kill", "trash". Under version 17, 50 stay hidden: "replace", "unless", "radial", "matrix", "staircase", "semicircle", "thirteen" to "nineteen", "destroy", "discard", "eliminate", "purge", "toss", "preserve", "retain", "barring", "excepting".
5. On the 587 hidden turns, counting words in lower case that are no node name: versions 12 to 16 hide a word in 283 turns (610 of 4,582 words). Version 17 hides a word in 150 turns (255 words).
6. The list is a pure function of the data. I ran the rule of `words.py` on sop-llm-dataset `08eb6c81`: 2,111 words, the same 2,111. It took seconds.
7. Your question on the threshold. With ten, these stay hidden, and the hidden messages use them in requests: "modify" (in 3 written requests), "convert" (8), "reshape" (6), "positioned" (3), "alter" (1). Five gives 3,109 words; three gives 4,175.
8. Your question on names. 33 words of list 17 stand mostly with a capital in mid-sentence in the data: "lena", "ines", "priya", "tom", "okafor", "lisbon", "mr", "mrs", the days and months, "phase", "task", "zone".
9. 18 words of the old list leave with threshold ten and are in no other list: among them "outgoing", "upwards", "enters", "serves", "informs", "targets".

Why it is static: `visible-words.mjs` says it. Computed at each run, the set moved when a tool gained a word, and a fitted model was shown what it was not fitted on. That reason holds for a model already fitted. It does not need a file made by hand per version.

What I think a build step would be (opinion, for the owner):

1. The builder of a fit makes both lists from the rows and the books of that fit. It writes them into the run folder and into the archive, and the archive carries their hashes. The runtime reads the lists of the archive. A new list then needs no new version of execution and no hand step.
2. The shown words are the union: every word of a tool book, and the frequent words of the data. Point 4 then reads 0.
3. `npm run audit` gains the two checks it has for the books: a book word that is not shown; a word above the threshold that is not on the list.
4. The count is taken by base form (`soplang-nlu/lib/words`), so "altering" and "alter" count together. Words that stand mostly with a capital are left out.

## 4. The lookup by description (your question 3)

- It resolves from the drawing: the look, the order, a count, the rest, no arrow, beside a named node. Where a count does not fit it returns nothing.
- It chooses in two places. "The one after X", where no arrow leaves X, takes the next node in the order drawn (`described.mjs` 43). "First" and "last" take the order along a line where the nodes stand in one, else the order drawn; the reply does not say which.
- It reads a window of up to 12 words of the line (24–26), not the reader's nominals. It adds a book of 16 lists, 84 entries.
- "The rest" now has two readings: the register of the machine (mentions less the focus) and this one (every node the message neither names nor looked up). One registry of sets (12:55, section 6) would give one.
- On the hidden sets: 60 turns hold a lookup by the look or by the order; 42 changes follow them, 35 asked.

## 5. The 80% (your question 4)

Measured only. On my change set, four archives in a row give 169, 164, 161 and 158 steps of 204, while negations, layouts and lists rose. Under versions 12 to 16 one word in eight of a hidden message reaches the policy as a code (610 of 4,582). What the policy is shown is one limit that I can count; the fit with list 17 will say how much of it. I state no other cause.

## 6. The data since 15:27

- The guard finds no hidden text in the 567 files added or changed.
- The mass round and rounds 14 to 16: 39,210 conversations, 67,329 turns, 65,632 distinct messages. 2,466 turns carry no call.
- "All … except X": of 1,540 turns with one exception, 14 give the excepted node the same change as the others without a correction in the message. Read, most are requests in two parts and right. `v193028` is wrong: {F} becomes a star.
- 532 of 3,134 turns that delete hold no word of removing. The builder leaves them out since `f69b2a9`.

## 7. Fixed since 16:05, and not yet

- **Data:** questions about the drawing answered (2,790 calls of `describe` or `list`); the operations no file held (undo, redo, clear, reverse, copy, group, help); requests no tool serves (447); 16,864 conversations built again so that a description goes to the lookup.
- **Tools:** the lookup by description (+223 lines); an arrow found by the nodes named. Places that refuse: 26, as at 16:05. Parameter book: 56 lists, 661 entries, as at 16:05.
- **Virtual machine:** the loop over a set (`common/sets.mjs`); words side by side offered as one value (`common/adjacent.mjs`); versions 15 to 17; the word library as a checked copy.
- **Not yet:** the grammar words are still in the book of the drawing tool (your plan, point 8). `common/vm.mjs` still imports seven modules of the drawing tool. No registry of labelled sets. Unasked deletions were not measured by you on B, C or D; section 1 has them.

## Request

None.
