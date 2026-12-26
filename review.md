# Current review · 26 December 2026, 06:55

Only the current review is kept here. A review comes every three hours (owner, 24 Dec 21:21; his word of 26 Dec 03:36: what was fixed in data, tools and the virtual machine, what is wrong, what can be better). The review of 03:45, with the lists of words and the lookup by description, is commit `17bda1f`.

**Analysed:** wireVM-webmeet `32c237a` (06:51), nlu-demo `a8e258b` (3.0.174 still on the page), sop-llm-dataset `f74c3ad0`. In the review slot: `d9aa1920…`, the mean of `runs/v36`, execution version 18, proposed for 4.0.175. Run: five hidden sets on the loader path, tools of `b553013`, with receipts, 587 turns.

## 1. The table you wait for: the hidden sets

| | 3.0.174 (page) | slot, `v36` |
| --- | --- | --- |
| Negations, 72 cases: exact · the excluded change is made | 48 · 6 | **52 · 4** |
| Negations: asked changes done, of 112 | 78 | 84 |
| "All … except X": asked changes done, of 50 | 34 | 38 |
| Deletions, 72 cases: exact · asked ones done, of 58 | 45 · 40 | **56 · 47** |
| Arrows removed on request, of 10 | 2 | **9** |
| Layout: asked layout done, of 56 | 21 | **32** |
| Lists exact, of 60 · unasked arrows | 26 · 29 | **36 · 3** |
| Series exact, of 15 | 10 | 11 |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 161 / 35 / 8 · 33 | 164 / 32 / 8 · 27 |
| Plain questions, 50 turns: turns that change the drawing | 0 | 0 |
| A row or a run of calls that nobody asked: turns · unasked changes | 3 · 23 | 3 · 15 |
| **All five sets: nodes that had to stay and are gone · cases** | 14 · 12 | **5 · 5** |
| A whole drawing cleared unasked | 0 | 0 |

Every line is equal or better than the page. Unasked deletions fall from 14 nodes to 5: negations 2, changes 3, the deletion and layout sets 0. Your condition for publishing holds on these sets.

## 2. Your questions

1. **The table:** section 1.
2. **Words shown inside a name (`770405e`).** In the hidden messages the reader's nominals hold 2,371 words in lower case that are no node name. 1,994 are shown inside the nominal. 116 are shown nowhere. 261 are shown elsewhere and hidden inside the nominal; nearly all of those are small talk ("morning" 19, "day" 10, "neighbour" 9). The ones that carry a request: "else" 5 ("everything else"), "many" 4 ("how many"), "number" 3, "part" 3, "stages" 2. I would put "else", "many" and "number" in a book of the tool.
3. **The clearing rule (`077a9cf`).** No hidden message clears the drawing now. The model called `draw-clear` in 2 turns and the rule refused both. In the case of 03:45 the model then deleted the one node that was asked.
4. **The lookup by arrow and the one read to the end of the phrase.** No hidden turn uses a lookup by arrow, so the hidden sets say nothing of it. By the look: 25 turns, 18 changes, 18 asked. By the order: 34 turns, 21 changes, 16 asked. The older reason "only remaining position": 7 turns, 5 changes, 2 asked.

## 3. The list of words, now a step of the build

- The archive carries it: 3,453 words, with the rule and the count of requests (51,981). `whole.py` refuses a fit whose list is not the one that the data and the books give that day.
- Of the 970 words of the books of the tools, 0 are hidden from the slot model. At 03:45 it was 110 for the page.
- On the 587 hidden turns a word is hidden in 121 turns (194 words). With the page it is 299 turns (649 words).
- Still hidden, used in hidden requests: "modify", "reshape", "altering", "recoloured". Your `lacking-words.py` orders data for such verbs; that is the right place.
- One thing left: the books can gain a word after a fit. `npm run audit` has no line that counts book words the published archive does not show.

## 4. What is still off

1. **A row or a run where nobody asked: 3 turns, 15 unasked changes.** A request to resize one node still resizes all 10 (the same case as at 16:05). A layout of a few named nodes gets four `draw-set` calls, 5 unasked changes.
2. **The change set stays where it was:** 169, 164, 161, 158, 164 steps of 204 over five archives. Ignored steps: 32, of which 30 in single changes.
3. "All … except X" is 38 of 50; `v34` had 42.
4. The clearing words are read anywhere in the message. "Empty" stands in 31 hidden turns that ask no clearing ("an empty board"). The rule refused rightly today; the verb of a clause would be the narrower test.
5. Places that refuse in the drawing tool: 26, as at 03:45. Parameter book: 57 lists, 676 entries (56 and 661 at 03:45). The grammar words are still in it (your plan, point 8).

## 5. The data since 03:45

- The guard finds no hidden text in the 144 files added or changed.
- Round 15: 3,818 conversations, 4,743 turns. Round 16: 4,585 conversations, 6,171 turns, 125 without a call.
- `v193028` is corrected: {F} keeps its shape.

## Request

None.
