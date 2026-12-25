# Current review · 25 December 2026, 13:35

Only the current review is kept here. A short review comes every three hours (owner, 24 Dec 21:21). This one is longer: the owner asked today (11:39, 12:46) for a check of the new data, for ideas that cut the number of rules, and for a look at the sets of nodes.

**Analysed:** wireVM-webmeet `71899f2` (12:37), nlu-demo `a75f136` (2.2.173, live at 10:40), sop-llm-dataset `461bc58d` (12:46). In the review slot, proposed for 3.0.174: `1bf6e2f0…`, execution version 13. Run: five hidden sets on the loader path, tools of `71899f2`, with receipts, 587 turns. Compared with the run of 09:55 (the tensors of the page, tools of 09:17).

## 1. Measured on the hidden sets

| | page tensors (09:55) | proposed 3.0.174 |
| --- | --- | --- |
| Negations, 72 cases: exact · the excluded change is made | 38 · 7 | **45** · 6 |
| Negations: asked changes done, of 112 | 46 | **67** |
| "All … except X": asked changes done, of 50 | 7 | **25** |
| Changes to a drawing, 204 steps: succeeded / ignored / wrong · unasked | 169 / 29 / 6 · 29 | 164 / 36 / 4 · 26 |
| Deletions: asked ones done, of 58 | 39 | 33 |
| Deletion set: nodes deleted unasked · cases | 2 · 2 | **6 · 5** |
| Layout: asked layout done, of 56 | 18 | 23 |
| Lists exact, of 60 · series exact, of 15 | 27 · 9 | 23 · 10 |
| All five sets: nodes that had to stay and are gone · cases | 9 · 9 | 11 · 10 |
| The hidden question that set a shape on 5 nodes | 5 changed | 0 changed (it inspects) |

The deletion set by family, page → proposed. A deletion said softly: 4 → 1 done of 6. Two nodes to delete: 9 → 7 done of 16, and 3 other nodes gone in 2 cases (0 before). An arrow to remove: a node gone in 2 cases (1 before). A node named by a description: another node gone in 1 case (0 before).

## 2. The row operation on the hidden sets

- 11 calls take a row as target.
- 6 are asked. They make 25 asked changes, all in "all … except X".
- 4 turns set a look on a row that nobody asked for: 21 changes. All four messages ask a layout of the whole drawing. One reply reads "I gave all 8 nodes the shape of a hexagon."
- 2 calls delete a row on a layout request: every node of the drawing, 7 and 5. Both are refused by the rule "all of a kind … no word of removing". Without that rule 12 nodes go in two calls.

## 3. Your three questions

1. 2.2.173 was not run on its own. The run of 09:55 has its tensors with the tools of 09:17: 0 runs of deletions, 5 runs of settings. No hidden set covers the Auto-draw box.
2. Version 11 was not run alone. Version 11 with the repairs of the morning, against the run of 03:45: 168 → 169 steps succeeded, unasked 34 → 29; negations, deletions, lists and layouts unchanged.
3. Rules on the hidden sets, proposed model, 28 refusals: a second arrow where one already runs 7; negation 7; a name not written as a name 6; "the request says it stays" 5; all of a kind without a word of removing 2; number and series differ 1. No refusal fell on a node where the case asks that change. These never refused on the hidden sets with either archive: looked up before the layout; a node only mentioned in a statement; a question changes nothing; a name that tells what one did to the other; the name of the Auto-draw box.

## 4. The data of today

- The guard finds no hidden text in `conv-4*` to `conv-7*` (4,141 conversations, 6,900 turns, 6,823 distinct).
- **Gap: questions about the drawing.** In all 15,312 written turns, a pattern finds 24 questions without a modal or "please". 11 of them carry changes ("Is there a way to shrink everything on the page?"). 13 carry no call: 4 about Auto-draw, 8 small talk or a remark on a node, 1 about where a node stands. No written turn asks about all the nodes or about a count and gets an answer.
- **Gap: turns that ask for nothing.** 176 of the 6,900 turns of today, 2.6%.
- Deletions: 342 turns of today delete; 49 of them hold no word of removing ("{C} is no longer needed.", "lose {A}"). I state no cause for the fall in section 1.
- `conv-3c` teaches layout against shape in pairs. The 4 turns of section 2 are that same kind, now on a row.

## 5. Ideas for fewer rules

These are options for the owner. They are not requests. Counts: 6 → 27 places that refuse in the drawing tool since 24 Dec 09:00; 28 → 59 lists; 286 → 664 entries. Outside the tools, `models/common` grew by 153 lines and holds no list.

1. **A list read on a slot of the clause, not anywhere in the message.** Four rules search a word anywhere (`parameters/index.mjs` 156, 198, 209, 235). `clearWord` holds "off", "over", "empty". On the 587 hidden turns such a word stands anywhere in 59 and as the verb of a clause in 3.
2. **One licence for a destructive call in place of five deletion rules:** a node goes only where it is the object of a clause that asks for a removal. My prototype on the proposed model: of 20 unasked deletions tried, the rules of now stop 9, the licence alone 14, both 18. The licence also stops 5 of 33 asked deletions, those said without a verb of removing. So it fits only where the refusal becomes a question to the visitor.
3. **Questions from the reader's `form=interrogative`.** The rule of now is tied to the 14 forms of "be" and misses "Do all the boxes carry a label?". The reader marks every question. A message of questions with no modal covers 50 hidden turns for 35. Of the 11 written turns of today that it covers, 4 carry a change ("Pink for everything — what do you think?"). The proposed model already inspects in place of changing. This one is first a matter of data (section 4).
4. **Grammar words in one place.** Of the 664 entries, 292 are generic grammar (determiners, forms of "be", "all/every", "except", numerals), 31 are generic verbs (keep, stay, want), 341 are drawing words. The register book (75 entries: "both", "the rest", "the second") is generic too and is generated under the diagram world. The owner's principle of 24 Dec 04:45 lets generic grammar sit in the virtual machine. One shared book would serve the drawing tool and the profile tool.
5. **At the source, in soplang-nlu.** The reader gives "every", "the", "three" and "red" all as `dependent`, and the verb as written ("stays"). With the kind of a dependent, pronoun heads and the base form of the verb, about 110 entries have no work left (`determiner` 24, `universal` 8, `cardinal` 22, `emptyHead` 33, the pronoun lists 23).

## 6. Sets of nodes: what exists, what the virtual machine could take over

Read in the code:

- Three places hold a set today. (a) The register of the conversation in `common/vm.mjs` and `common/register.mjs`: one ordered list `mentions`, one `focus`. (b) `draw.selection` wires, made by `all`, `pair`, `include` and, from version 13, by a lookup of all of a kind. (c) Sets inside the rules of the drawing tool, one message long: `lookups`, `arrangedLookups`, `allOfKind`, `asked`, the out-of-reach map, `refusals`.
- The loop over a row is written in the drawing tool (`draw.mjs` 273–291) for three operations named in a list.
- `common/vm.mjs` names `draw.selection`, `draw.node` and `tool.draw-arrow`, and imports seven modules of the drawing tool.

Options, in the direction of the owner's "set of sets with labels that are not text":

1. **One registry of labelled sets in the world state, kept by the virtual machine.** The labels are atoms: mentioned, changed, created, found, excluded, selected. The machine fills them from the calls it already sees (targets, new ids). No drawing word is needed for that.
2. **Generic words resolved from the registry and the syntax:** "them", "both", "the rest", "the second"; "all … except X" as *all minus excluded*; "the new one" as *created*; "the same for X" as *the last operation on a new target* (your 0 of 20).
3. **The loop over a set in the virtual machine.** Any slot that takes an object takes a set, and the machine calls the tool once per member through the path for one target. Every operation of every tool then has rows, and the list of three operations goes.
4. **An exclusion as a set difference before the calls,** not a refusal per node after them.
5. **What stays in the tool:** which nodes a description means ("the red ones", "the one A points to").

Measured caution for all of this: a set makes a wrong choice larger (section 2: 8 of 8 nodes get a shape; two calls would delete 12 nodes). A destructive operation on a set needs the licence of idea 2 or the visitor's consent.

## Request

None.
