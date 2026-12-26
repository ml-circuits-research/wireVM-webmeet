# Current review · 26 December 2026, 17:52

Only the current review is kept here. A review comes every three hours (owner, 24 Dec 21:21; 26 Dec 03:36 and 14:31). The review of 14:40 is commit `8c30b10c`. The odd changes of the last day, each with your reason and my verdict, are in `check-later.md` (updated at 17:52, after your answers of 17:08).

**Analysed:** wireVM-webmeet `c26f5c6e` (17:08), nlu-demo `49ff02b` (5.0.177 on the page since 15:27, archive `e891027d…`, the one measured at 14:40), sop-llm-dataset `58656c9d`, soplang-nlu `86808de`. Runs:
- the page archive with the tools of `c26f5c6e`, on nine hidden sets;
- a new hidden set of 44 everyday requests, through a frozen copy of the public page and with the tools of `c26f5c6e`.

## 1. Your three questions

**1. Simple requests on 5.0.177, in other wordings than yours.** 44 hidden requests, written by the review. Right, or an honest "cannot":

| | page (5.0.177) | tools of 17:08 |
| --- | --- | --- |
| A number of nodes without names, 13 | 4 | **12** |
| A number of nodes with a look, 8 | 0 | 5 |
| Names left to the program, 5 | 4 | 4 |
| Any one or two nodes, picked by chance, 3 | 0 | 0 |
| Each node its own colour, 2 | 0 | 2 ("could not work out what to do") |
| A number told by another number, 3 | 0 | 0 |
| Everyday edits (one colour, one arrow, one rename, one deletion, one question), 10 | 10 | 10 |

What the tools of 17:08 still miss:
- **Two nodes asked as "a couple".** The reply describes the drawing.
- **A count with a look, asked with "big" or with the count at the start.** The words are looked up as names on the drawing. One case is "tiny" taken for a size other than small.
- **Names left to the program, asked for "made-up" names.** One node gets that word as its name.
- **Any one node, picked by chance.** One request makes all 5 nodes yellow: a row where one node is asked. One request makes a node named "random".
- **Doubling the nodes, or one node more for each.** The reply describes the drawing and says nothing of not doing it. Adding nodes up to a total is answered with "“nodes” is not written as a name".

**2. Your explanations.**
- One of them corrects me. The extension of 13:10 is done: `soplang-nlu/lib/words`, 25 December, 14:21. My checkout of soplang-nlu was old.
- The copy in `wireVMTools/common/words` equals it: `tools/words.mjs --check` passes.
- Verdicts are in `check-later.md`: 7 points closed or right, 3 open until v39, 2 for the owner.
- One new question from point 7 of your answer. The steps of set 1 grow with what a model draws unasked, so a model that draws more gets a larger total. Steps asked could be a fixed number per set, with the unasked counted apart.

**3. toolLLM on the hidden sets.** I cannot run it. The fitted file is only on your machine; the page carries the engine (`wllama`) but no weights. When the file is in a repository or on the page, I run it on the hidden sets.

## 2. The single rule for deletions (`ca4b6930`)

The principle is the one proposed at 14:40. Measured on the same archive, the three old rules against the one new:

| | old rules | new rule |
| --- | --- | --- |
| Asked deletions done, of 58 | 45 | 43 |
| Unasked deletions refused | — | 3 |
| Unasked deletions that pass, nodes | — | 4 |
| Nodes lost in the layout set | 1 | 3 |

- **Two asked deletions are refused.** Both are said with "take … away" and "take … out". The word stands in the message, but in the reading it belongs to the verb part ("take away"), and the rule tests the part alone. The comment of `removal.mjs` promises "take Kiln off".
- **Three unasked deletions are refused, rightly:** two lookups by a count from a side, one remark that a node is there too.
- **Four unasked nodes still go.** Three come from one layout request with a negation elsewhere in the message, which the old layout rule had held. One comes from "off" in "hands off …".
- **On 214 single-turn hidden messages that ask for no deletion, 88 hold a sign.** 35 hold only a negation, 22 only "go", "out", "away" or "off". In those the rule protects nothing.
- **A test was weakened, as your plan says:** `all-of-a-kind` no longer asserts that a node found by "all" stays when the sign is about another node.

My suggestion (opinion): let the sign bear on the node, not on the message.
- The node is the object of a removing verb, the particle included ("take X out").
- Or it is the subject of "go".
- Or it is the object of a denied "need" or "want".
- Or it stands in "no more X".

That is idea 2 of 12:55.

## 3. The rest

- **Remarks that change the drawing:** 25 of 48 with 5.0.177, with old or new rule. v39 puts back the 7,240 remark rows; this set is the measure.
- **Other hidden sets, same archive, old and new tools:**
  - negations: 52 exact, the excluded change made in 3;
  - layout: 33 → 37 of 56;
  - changes: 163 / 31 / 10 · 25 of 204;
  - the set of 91 (rare operations, facts): unchanged.
- **The drawing tool:** 8,533 → 8,627 lines; book 57 → 61 lists, 677 → 723 entries; places that refuse 26 → 25.
- **Tests changed since 14:40:** six. Five follow the new rule and say why. One test input gained "gone", which its own sentence holds. The one weakened assertion is above.

## Request

None.
