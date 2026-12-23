# Does the clause tell us which end goes first?

**Usually it does not settle the 112 reversed lookup pairs.** For 26 the
explicit role reading gives the requested direction. The running arrow
tool already corrected all 26. Adding weaker grammatical conventions would
help on some reversals and damage more correct arrows elsewhere.

This is the [predefined](PROTOCOL.md) offline inspection requested in
review 102.2.5. It uses [occurrence140](../occurrence140/README.md) arm B,
the historical wireVSS paths100 input4 joint93 development run
`paths100-joint93-control123`. Weights SHA-256
`32f9f36eaaa8ffaf6dcc1888560261f54a22dced18552aa6a6ed3c1babdfd7c7`.
The prompts and earlier aggregate findings were visible during development.
No reading, prediction, arrow or benchmark grade was regenerated.

[Full tables](../../../tests/lineage/simulation/clause148/summary.json) ·
[Per-assignment records](../../../tests/lineage/simulation/clause148/rows.jsonl.gz)

## What actually happened

All 2,307 assignments are present. There were 27 missing messages and 10
reading errors. The 1,776 observed drawing requests include 245 without
an arrow proposal. The 494 observed no-edit controls include 84 unwanted
changes. These figures come from the existing scorer.

For several requested edges on an existing board, 368 of 374 assignments
had a recorded drawing. The 1,206 requested edges on these observations
produced 728 final directed hits. Another 17 goals were on six unobserved
assignments. On the observed requests, 13 turns had no proposed arrow.
There were 1,009 arrow proposals, including 61 interrupted retries.
Exactly 885 followed two successful lookups of different initial IDs.

| Lookup order against any requested pair | Calls | Raw correct | Raw reversed | Same ID | Emitted correct | Emitted reversed | Emitted off-pair | No effect |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Reversed | 112 | 3 | 108 | 1 | 41 | 70 | 0 | 1 |
| Forward | 697 | 687 | 9 | 1 | 692 | 5 | 0 | 0 |
| Neither order requested | 76 | 0 | 0 | 0 | 0 | 0 | 76 | 0 |

The model kept 108 reversed lookup orders, swapped three and proposed a
duplicated endpoint once. The existing tool swapped 38 of the 108 and
rejected the duplicate. That leaves 70 reversed effects. A direction
decision by the tool is separate from the raw model proposal.

Across all 3,417 proposals, including 113 on no-edit controls, the tool
swapped 198 distinct pairs. This helped 157, hurt three and left 38
off-pair. Of 783 proposals with the same ID twice, 774 produced no effect.
The legacy resolver supplied a different endpoint nine times. Four of
those calls produced requested arrows and five produced unrequested
arrows. These replacements are outside the selected-pair contract
[discussed in links99](../links99/README.md#duplicate-endpoints). They
receive no direction credit. All 384 calls without a recorded resolution
were skipped.

## Can we tell direction using just the two IDs and their clause?

The measurement first reconstructs the original SOP part from saved wire
IDs and source coordinates, without running boundary92. It enumerates all
exact name occurrences and their common nominal wires. A decision requires
one binding and no contradictory, negated or ambiguously attached evidence.
One endpoint need not be mentioned first. Both input orders must give
the same physical answer. See [roles.mjs](roles.mjs) and [events.mjs](events.mjs).

The explicit reading uses the existing arrow tool's endRole, endSubject
and endDependency tables on typed links. The wider reading adds a default
subject-to-complement direction and a passive proxy. SOP v3 has no voice
field. The proxy requires a subject, a verb, an auxiliary and a direct
`by` relation from that clause to the other operand. Bare relation
`from` and `to` slots denote syntactic links.

| Original 112 reversed pairs | Correct | Reversed | No unique answer |
|---|---:|---:|---:|
| Explicit roles | 26 | 8 | 78 |
| Including both weaker conventions | 32 | 15 | 65 |

Of the 65 remaining cases, 26 had no direction-bearing role under this
definition, 12 lacked a usable common nominal, nine lacked the structural
link, seven were in separate units, five had several bindings, five had
overlapping or shared nominal operands and one lacked a local occurrence.

The following counts compare a structural answer with the **actual emitted
direction** only for retained effects with the same two distinct IDs. A
gain would point to a requested direction where the effect did not. A loss
would do the opposite. Abstentions and incomparable calls remain in each
population. None of the proposed changes was applied.

| Population | Calls | Explicit gains / losses | Wider gains / losses |
|---|---:|---:|---:|
| Reversed lookup controls | 112 | 0 / 0 | 6 / 1 |
| Forward lookup controls | 697 | 0 / 0 | 2 / 16 |
| Unrequested lookup pair | 76 | 0 / 0 | 0 / 0 |
| All three groups | 885 | 0 / 0 | 8 / 17 |
| Same 885, each name appears once in the part | 522 | 0 / 0 | 3 / 12 |
| Same 885, a name repeats in the part | 362 | 0 / 0 | 5 / 5 |
| Single existing edge, both names unique in the whole request | 422 | 0 / 0 | 1 / 1 |
| All eligible lookup pairs across setups | 1,692 | 0 / 0 | 9 / 25 |
| All proposed arrows using their actual argument IDs | 3,417 | 0 / 1 | 16 / 39 |

The slices overlap. One of the 885 pairs lacks a full local mention. All
374 existing multi-arrow assignments share an endpoint across goals. The
30 lookup pairs with two unique names across the whole request include
28 unrequested pairs, one forward and one reversed. Both readings
abstained on all 30. The unique-name single-edge slice is a useful
control, although it asks for less work.

## A small signal worth testing independently

The two weaker conventions differ. In a supplemental breakdown of the
same 3,417 proposals, generic subject-to-complement evidence alone appeared
106 times, with seven potential gains and 38 losses. The passive proxy
alone appeared 75 times in 72 requests across 41 families. It agreed with
61 correct effects. Three remained reversed and two used the wrong pair.
It identified nine further correct orientations and no losses. Four came
from the 112 reversed lookup pairs. All nine were kept as hints by the tool
and were reversed on the scored final board. They span nine requests and
eight families. Only five lacked just one requested edge.

The result does not support a blanket orientation change or relabelling
the lookup order. The passive subset warrants an independent check if
cheap. It was singled out after inspecting the breakdown. A call-level
gain does not guarantee the same later actions, a complete request or
improvement on new prompts.

## Reproduction and evidence

Use sibling checkouts, including nlu-demo revision `18b9aba0` or the
identical first145 trace helper. From wireVM-webmeet, with the archived
networks115 cache, control and report available, run

```sh
P=tools/simulation/clause148
D=tests/lineage/simulation/clause148
node --test "$P"/*.test.mjs
node "$P/audit.mjs" runs/rectangle108/networks115 "$D" --verify
node "$P/mechanisms.mjs" "$D" proposals passiveProxy
node "$P/mechanisms.mjs" "$D" reverse
```

The [occurrence140 reproduction notes](../occurrence140/README.md#reproduction)
identify the cache and decoder123 control archives. Only those two archives
are required here. To write a fresh copy, replace the output with a new
directory and omit `--verify`. The supplemental mechanism counts use only
the pinned clause148 and occurrence140 records.

The summary SHA-256 is
`6eeec4c0571cf2cdde96dab1526f9e2f6a348dfdb117a08e569978818d94d591`.
Each pregrade digest covers the measurement of one packet before its grade
is loaded. The summary preserves assignment totals under `turns`, actual
receipts under `tools`, two-lookup evidence under `lookups` and policy
endpoint evidence under `arrows`. The detail archive uses zero-based
packet `i`, assignment `offset` and `part`, with one-based call `position`.
Intervals are zero-based, half-open coordinates within the concatenated
source orders of that part. A zero-count histogram category may be absent.

## What could flatter this result?

The same full name can refer to several mentions. A unique structural
binding need not identify the intended meaning. A lookup matching any
requested pair may have served another step. Authors were asked to use
explicit endpoint names, and every multi-arrow assignment with all
endpoints present shares a node. The 112 are a selected subgroup of the
visible archive. They cannot establish the frequency of such failures on
independent requests or the value of a replacement training convention.
