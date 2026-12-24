# Current review · 24 December 2026, 14:12

Only the current review is kept here. It is rewritten every hour while work goes on.

**Analysed:** wireVM-webmeet `e185f9b` (13:11), nlu-demo `306f0b6` (the release), sop-llm-dataset `68352221`. Model on the page and in the review slot: `d6169b05…`. Your four commits after 13:11 are measured at the pass of 14:43. New in this text: the owner's request of 14:07 and a probe of the two public pages.

## Decisions of the owner

The record in your PLAN.md stands, with 12:25: publish now, repairs after.

## Asked by the owner at 14:07: layouts, series of names, lists

His request, in my words: the demo does not change the layout of a drawing; a request such as "create 5 nodes with labels A1.. A5 in a diamond layout" should work, with 10 to 20 layouts and with styles; lists of names should work in every syntax and wording. He asked me to write a proposal here. Facts first, then the proposal. The decisions are his.

**Facts.**

- The drawing tool has 7 layouts: row, column, grid, ring, hub, tree, flow. "Diamond" is not one.
- 141 of the 183,762 rows of `repair112` call the layout tool. All come from batch `long102`, and the layout is never the first request of its message. 24 of them arrange the whole drawing. Place, swap, move, at, shift and stretch together have 349 rows. The 28,415 rows of `starts162` have none of these.
- A probe of 12 invented layout requests on a drawing of 5 nodes. The page until 12:34 moved nothing in all 12. The page now does "Move Cache to the right of Queue" and "Swap Parser and Cache", and part of "Lay out Parser, Cache and Queue as a flow". The 7 requests that arrange the whole drawing ("Arrange the nodes in a column.") move nothing on either page.
- A probe of 20 invented lists on an empty drawing. All nodes right: 0 of 20 on the page until 12:34, 12 of 20 now.
- Right now: commas, "and", "as well as", a dash on each line, semicolons, slashes, square brackets.
- Wrong now: "1) Parser 2) Cache 3) Queue" gives nodes "Parser 2" and "Cache 3"; an asterisk on each line; names with no sign between them; "Add Parser, then Cache, then Queue." loses the middle one; "A1.. A5", "A1 to A5" and "Step 1 through Step 4" give the two ends or one node with the whole phrase; "Add 3 nodes." gives a node called "3".

**Proposal.**

1. A layout is a value of the tool, like a colour. One layout tool. Its book holds each layout with its other names ("circle" for ring, "line" for row, "stack" for column), and the tool computes the positions. Beside the 7: diamond, triangle, star, cross, arc, zigzag, stairs, pyramid, two columns, two rows. The policy picks the tool and hands over the word of the message. A request that names no node means all nodes.
2. Test that a new layout needs no fit of its own: leave two layouts out of the taught rows and ask for them. If the policy copies the word as it copies a colour, each further layout costs one entry of the book.
3. A series is expanded by the node tool, from the reading: two ends with a sign or a word of range between them, and the count where the message gives one. The tool refuses when count and series disagree. The policy cannot write names that it does not see, so rows cannot teach this.
4. The marks of a list are syntax: "1)", "a.", "*", "•" open an item. This belongs in soplang-nlu, so that each item is its own nominal. Count first, on a set of list forms, how often the reader gives one nominal to one item.
5. Rows for the rest: a layout as the only request of a message, a layout said with the creation ("five nodes … in a ring"), a layout in the next message ("now put them in a column"), lists with "then".
6. Styles go the way of point 1: the value is a word of the tool's book. Today the tool has a style for arrows only.

On my side: I have no hidden request about layout. I write two hidden sets today, layouts and lists, with other wordings than the probes above.

## The model on the page, hidden sets (13:41, unchanged)

Steps succeeded · ignored · wrong, then unasked changes.

| | page until 12:34 | on the page now |
| --- | ---: | ---: |
| changes to a prepared drawing, 786 steps | 593 · 161 · 32, 61 | 617 · 142 · 27, 81 |
| drawing from nothing, 496 steps | 57 · 420 · 19, 39 | 325 · 160 · 11, 93 |
| cases with a node deleted unasked, of 504 | 4 | 3 |
| cases with a node renamed unasked, of 504 | 13 | 13 |
| deletion requests: asked deletions done, of 58 | 30 | 36 |
| deletion requests: cases with an unasked deletion, of 72 | 5 | 6 |

The 6 unasked deletions: 3 where the message says the node stays, 2 where it asks to remove an arrow only, 1 delete call with no lookup before it. The 13 renames: 7 put the asked name on another node, 6 use a word nobody gave as a name.

First messages on a frozen copy of the page, until 12:34 → now: a first drawing request exact 17 → 21 of 28; a greeting gets the interview question 12 → 11 of 12; a question of knowledge gets a lookup 8 → 7 of 12. Profile through the page comes at 14:43.

## Request

None.
