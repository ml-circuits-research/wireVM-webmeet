# R44.1 · Drawing decisions on the public development panels

Each row below comes from an existing saved run. Counts retain all failed requests. The archived pass flag remains the only end-to-end result. Intermediate counts are diagnostics. No policy or executor was rerun. See the [names and lookup comparison](diagnosis.md) for the two earlier fits.

## Description handoff on 56 boards

Each run uses the [same requests](cases.md) with the base vocabulary and the optional extension. “Whole” is the archived fullHint flag. It requires every annotated evidence term in the first lookup argument. “Available” counts requests with that evidence in one offered value. “Retrieval” checks the recorded status, candidate IDs and required match basis. The last action must be a colour change or a clarification, according to the annotated status. “Chain” requires whole evidence, exact retrieval, the right final arguments or pending alternatives and a pass. A board may pass without that complete chain.

| Run | Find first | Whole / available | Retrieval | Whole and retrieval | Right final kind | Right final args after retrieval | Chain | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-authored · base | 41 | 21/34 | 8 | 6 | 24 | 8 | 6 | 9 |
| toolVSS-authored · extended | 41 | 21/34 | 15 | 14 | 31 | 15 | 14 | 16 |
| wireVSS-authored · base | 43 | 14/34 | 7 | 5 | 19 | 7 | 5 | 9 |
| wireVSS-authored · extended | 43 | 14/34 | 16 | 14 | 26 | 15 | 13 | 17 |

There are 38 requested edits and 18 required clarifications. The following counts separate those outcomes with the extension installed.

| Run | Rows | Available | Whole | Retrieval | Right args after retrieval | Chain | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-authored · found | 38 | 20 | 11 | 6 | 6 | 6 | 7 |
| toolVSS-authored · ambiguous | 12 | 10 | 8 | 6 | 6 | 6 | 6 |
| toolVSS-authored · missing | 6 | 4 | 2 | 3 | 3 | 2 | 3 |
| wireVSS-authored · found | 38 | 20 | 7 | 7 | 6 | 6 | 8 |
| wireVSS-authored · ambiguous | 12 | 10 | 6 | 6 | 6 | 6 | 6 |
| wireVSS-authored · missing | 6 | 4 | 1 | 3 | 3 | 1 | 3 |

## Label handoff on 48 requests with three variants each

The [transfer panel](transfer.md) has 108 requests with edits, 18 inspection questions and 18 remarks. The first two groups require a target. A remark has no required lookup. “Whole” requires the first call to be draw-find with the exact typed literal for the first intended node label. An arrow starts with its source. The raw report also counts any first query that contains the complete label with extra words. These logs omit the lookup observations and candidate lists. Actual retrieval and value availability are unknown here.

After a whole first label, “Kind” checks the first non-find call and the colour property where applicable. “Node” also checks its target or arrow source. “Committed node” counts that subset without errors or a pending request, regardless of the value or destination. “Args” checks the first action and includes the destination or value. “Effect” adds a committed first goal from the board or inspection trace with no error or pending clarification. “Pass” applies to the full request over all rows.

| First goal | Rows | Find first | Whole | Kind | Node | Committed node | Args | Effect | Whole and pass | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-authored · targeted | 126 | 120 | 48 | 42 | 37 | 23 | 30 | 23 | 22 | 23 |
| toolVSS-authored · edits | 108 | 102 | 35 | 29 | 24 | 10 | 17 | 10 | 9 | 10 |
| toolVSS-authored · colour | 66 | 63 | 15 | 13 | 13 | 7 | 13 | 7 | 6 | 6 |
| toolVSS-authored · arrow | 42 | 39 | 20 | 16 | 11 | 3 | 4 | 3 | 3 | 4 |
| toolVSS-authored · inspect | 18 | 18 | 13 | 13 | 13 | 13 | 13 | 13 | 13 | 13 |
| wireVSS-authored · targeted | 126 | 124 | 64 | 54 | 52 | 33 | 48 | 33 | 30 | 31 |
| wireVSS-authored · edits | 108 | 106 | 54 | 44 | 42 | 23 | 38 | 23 | 20 | 20 |
| wireVSS-authored · colour | 66 | 64 | 29 | 26 | 26 | 12 | 23 | 12 | 12 | 12 |
| wireVSS-authored · arrow | 42 | 42 | 25 | 18 | 16 | 11 | 15 | 11 | 8 | 8 |
| wireVSS-authored · inspect | 18 | 18 | 10 | 10 | 10 | 10 | 10 | 10 | 10 | 11 |

| Arrow first | Rows | Source first | Both labels first | Same endpoint twice after both | Right endpoints after both | Committed arrow after both |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS-authored | 42 | 20 | 13 | 6 | 4 | 3 |
| wireVSS-authored | 42 | 25 | 17 | 0 | 15 | 11 |

### Initial label by category

Each label category has 21 targeted rows from seven roots. Cells give the exact first label count followed by all final passes, including those with other plans.

| Run | exact | two-word | shared-stem | code | invented | near-spelling |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS-authored | 12 · 4 | 1 · 0 | 3 · 1 | 12 · 4 | 9 · 7 | 11 · 7 |
| wireVSS-authored | 12 · 7 | 1 · 0 | 10 · 2 | 12 · 6 | 13 · 7 | 16 · 9 |

## Two and three requested actions

Each comparison drops only draw-find. An unexpected clarification, acknowledgement or other operation remains in the sequence. “Count” requires the same number of remaining calls as goals. “Operations” requires the same ordered tool names. “Types” also checks the property of every colour edit. “Args” checks every typed argument. “Every label” separately requires the complete sequence of lookup arguments in goal order, including each arrow destination. “Goals” counts individual archived successes. A rejected transaction receives no partial credit.

| Run · goals | Rows | Count | Operations | Types | Args | Every label | Goals | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-authored · 2 | 42 | 6 | 1 | 0 | 0 | 3 | 3/84 | 0 |
| toolVSS-authored · 3 | 30 | 1 | 0 | 0 | 0 | 0 | 2/90 | 0 |
| wireVSS-authored · 2 | 42 | 18 | 5 | 5 | 3 | 7 | 7/84 | 3 |
| wireVSS-authored · 3 | 30 | 8 | 4 | 0 | 0 | 0 | 4/90 | 0 |

### Variants and consistency

Each variant repeats the same 48 roots. Swapped changes names while permuted changes storage order. “All three” counts only roots meeting the named condition on every variant. Each variant has 42 requests that need a target and 24 requests with multiple edits.

| Run | Whole /42 | Node after whole | Targeted pass /42 | Count /14 | Types /14 | Two pass /14 | Count /10 | Types /10 | Three pass /10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-authored · original | 15 | 9 | 6 | 2 | 0 | 0 | 0 | 0 | 0 |
| toolVSS-authored · swapped | 18 | 16 | 11 | 1 | 0 | 0 | 0 | 0 | 0 |
| toolVSS-authored · permuted | 15 | 12 | 6 | 3 | 0 | 0 | 1 | 0 | 0 |
| toolVSS-authored · all three | 12 | 8 | 6 | 1 | 0 | 0 | 0 | 0 | 0 |
| wireVSS-authored · original | 20 | 16 | 10 | 6 | 2 | 1 | 3 | 0 | 0 |
| wireVSS-authored · swapped | 23 | 19 | 11 | 6 | 1 | 1 | 2 | 0 | 0 |
| wireVSS-authored · permuted | 21 | 17 | 10 | 6 | 2 | 1 | 3 | 0 | 0 |
| wireVSS-authored · all three | 16 | 13 | 9 | 4 | 1 | 1 | 2 | 0 | 0 |

## Where requests are lost

**toolVSS-authored** · With the vocabulary extension, 7 of 38 edits and 9 of 18 clarifications succeeded. Among the 108 named edits, 73 missed the exact first label. Of the 35 with a correct first label, 6 omitted or chose the wrong first action and 12 used incorrect arguments. Another 7 did not commit the correct first effect. 0 of 72 multi-action requests produced the expected ordered action kinds, even before checking targets and values. Among 13 requests that opened with both intended arrow labels, 6 used the same node twice in the first arrow call.

**wireVSS-authored** · With the vocabulary extension, 8 of 38 edits and 9 of 18 clarifications succeeded. Among the 108 named edits, 54 missed the exact first label. Of the 54 with a correct first label, 10 omitted or chose the wrong first action and 6 used incorrect arguments. Another 15 did not commit the correct first effect. 5 of 72 multi-action requests produced the expected ordered action kinds, even before checking targets and values. Among 17 requests that opened with both intended arrow labels, 0 used the same node twice in the first arrow call.

## What could inflate the apparent gain

A correct clarification raises the 56-board total without adding a successful edit. An exact first arrow source can coexist with a wrong destination. The transfer rows repeat 48 underlying requests. Changes in storage order or names can expose fragile choices, but these repetitions are dependent observations. The archived first query proves which argument was passed. Correct selection of that argument alone does not establish how the model used the lookup result.

## Examples from the archived calls

First original row matching each failure for each new model in archive order. These examples illustrate different failure points. They are visible development material.

**Incomplete name** · toolVSS-authored · transfer41-15-original

> Add an arrow from Fenwick Lock to Melrose Mill. While you’re there make Chiltern Rise red and Eldon Pier green.

Lookup arguments in order were `Fenwick → Mill → Chiltern`. Other calls were `tool.draw-ask(issue.target) → tool.draw-ask(issue.which)`.

**Right first name, wrong action** · toolVSS-authored · transfer41-32-original

> Let ZV7102 point to ZV7201 with an arrow. Please use purple on ZV7134 and teal on ZV7166.

Lookup arguments in order were `ZV7102 → ZV7166`. Other calls were `tool.draw-set(ZV7102, p.colour, purple) → tool.draw-arrow(ZV7166, ZV7166)`. The executor reported “Two different nodes required”.

**Both endpoint labels supplied, wrong arrow** · toolVSS-authored · transfer41-02-original

> How about an arrow starting at Cagliari and ending at Tarragona?

Lookup arguments in order were `Cagliari → Tarragona`. Other calls were `tool.draw-arrow(Tarragona, Cagliari)`.

**Right first edit, transaction failed** · toolVSS-authored · transfer41-48-original

> Could we have Trevonnae in blue, an arrow from Trevanna to Trevalle, and Trevonn in purple?

Lookup arguments in order were `Trevonnae → Trevanna → Trevalle`. Other calls were `tool.draw-set(Trevonnae, p.colour, blue) → tool.draw-arrow(Trevanna, Trevanna)`. The executor reported “Two different nodes required”.

**Incomplete name** · wireVSS-authored · transfer41-15-original

> Add an arrow from Fenwick Lock to Melrose Mill. While you’re there make Chiltern Rise red and Eldon Pier green.

Lookup arguments in order were `Lock`. Other calls were `tool.draw-ask(issue.target)`.

**Right first name, wrong action** · wireVSS-authored · transfer41-02-original

> How about an arrow starting at Cagliari and ending at Tarragona?

Lookup arguments in order were `Cagliari`. Other calls were `tool.draw-ask-link(issue.from, Cagliari)`.

**Both endpoint labels supplied, wrong arrow** · wireVSS-authored · transfer41-19-original

> Can we start an arrow at Juniper Retake? It should point to Juniper Rental.

Lookup arguments in order were `Juniper Retake → Juniper Rental → It → Rental`. Other calls were `tool.draw-arrow(Juniper Rental, Juniper Retake) → tool.draw-ask(issue.target)`.

**Right first edit, transaction failed** · wireVSS-authored · transfer41-30-original

> Can you point an arrow from ZV7134 towards ZV7204 and change ZV7100 to orange?

Lookup arguments in order were `ZV7134 → ZV7204 → ZV7100`. Other calls were `tool.draw-arrow(ZV7134, ZV7204) → tool.draw-arrow(ZV7100, ZV7100)`. The executor reported “Two different nodes required”.

## Reproduction

Run `python3 -B tools/simulation/lookup41/diagnosis.py --authored` from wireVM-webmeet. The [aggregate report](diagnosis-authored.json) includes source hashes, category breakdowns and per-variant counts. The [per-request diagnostics](diagnosis-authored.jsonl.gz) join each fixture ID with its typed actions. Actual calls, boards and decisions remain in the source archives.

- toolVSS-authored · [cases](toolVSS-authored-cases.jsonl.gz) · [transfer](toolVSS-authored-transfer.jsonl.gz)
- wireVSS-authored · [cases](wireVSS-authored-cases.jsonl.gz) · [transfer](wireVSS-authored-transfer.jsonl.gz)
