# R44.1 · Drawing decisions on the public development panels

Each row below comes from an existing saved run. Counts retain all failed requests. The archived pass flag remains the only end-to-end result. Intermediate counts are diagnostics. No policy or executor was rerun. See the [authored fit](diagnosis-authored.md) for the independent recount on that candidate.

## Description handoff on 56 boards

Each run uses the [same requests](cases.md) with the base vocabulary and the optional extension. “Whole” is the archived fullHint flag. It requires every annotated evidence term in the first lookup argument. “Available” counts requests with that evidence in one offered value. “Retrieval” checks the recorded status, candidate IDs and required match basis. The last action must be a colour change or a clarification, according to the annotated status. “Chain” requires whole evidence, exact retrieval, the right final arguments or pending alternatives and a pass. A board may pass without that complete chain.

| Run | Find first | Whole / available | Retrieval | Whole and retrieval | Right final kind | Right final args after retrieval | Chain | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-names · base | 21 | 12/34 | 4 | 3 | 23 | 1 | 1 | 7 |
| toolVSS-names · extended | 21 | 12/34 | 12 | 12 | 23 | 5 | 5 | 9 |
| wireVSS-names · base | 27 | 8/34 | 4 | 3 | 30 | 1 | 1 | 10 |
| wireVSS-names · extended | 27 | 8/34 | 8 | 7 | 29 | 1 | 1 | 11 |
| toolVSS-lookup · base | 50 | 19/34 | 10 | 7 | 21 | 10 | 7 | 10 |
| toolVSS-lookup · extended | 50 | 19/34 | 21 | 18 | 31 | 21 | 18 | 21 |
| wireVSS-lookup · base | 40 | 21/34 | 7 | 5 | 21 | 6 | 4 | 9 |
| wireVSS-lookup · extended | 40 | 21/34 | 19 | 17 | 29 | 17 | 15 | 20 |

There are 38 requested edits and 18 required clarifications. The following counts separate those outcomes with the extension installed.

| Run | Rows | Available | Whole | Retrieval | Right args after retrieval | Chain | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-names · found | 38 | 20 | 5 | 5 | 5 | 5 | 9 |
| toolVSS-names · ambiguous | 12 | 10 | 6 | 6 | 0 | 0 | 0 |
| toolVSS-names · missing | 6 | 4 | 1 | 1 | 0 | 0 | 0 |
| wireVSS-names · found | 38 | 20 | 3 | 2 | 1 | 1 | 11 |
| wireVSS-names · ambiguous | 12 | 10 | 5 | 5 | 0 | 0 | 0 |
| wireVSS-names · missing | 6 | 4 | 0 | 1 | 0 | 0 | 0 |
| toolVSS-lookup · found | 38 | 20 | 9 | 9 | 9 | 8 | 9 |
| toolVSS-lookup · ambiguous | 12 | 10 | 7 | 7 | 7 | 7 | 7 |
| toolVSS-lookup · missing | 6 | 4 | 3 | 5 | 5 | 3 | 5 |
| wireVSS-lookup · found | 38 | 20 | 13 | 10 | 8 | 7 | 11 |
| wireVSS-lookup · ambiguous | 12 | 10 | 8 | 8 | 8 | 8 | 8 |
| wireVSS-lookup · missing | 6 | 4 | 0 | 1 | 1 | 0 | 1 |

## Label handoff on 48 requests with three variants each

The [transfer panel](transfer.md) has 108 requests with edits, 18 inspection questions and 18 remarks. The first two groups require a target. A remark has no required lookup. “Whole” requires the first call to be draw-find with the exact typed literal for the first intended node label. An arrow starts with its source. The raw report also counts any first query that contains the complete label with extra words. These logs omit the lookup observations and candidate lists. Actual retrieval and value availability are unknown here.

After a whole first label, “Kind” checks the first non-find call and the colour property where applicable. “Node” also checks its target or arrow source. “Committed node” counts that subset without errors or a pending request, regardless of the value or destination. “Args” checks the first action and includes the destination or value. “Effect” adds a committed first goal from the board or inspection trace with no error or pending clarification. “Pass” applies to the full request over all rows.

| First goal | Rows | Find first | Whole | Kind | Node | Committed node | Args | Effect | Whole and pass | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-names · targeted | 126 | 61 | 29 | 20 | 20 | 9 | 12 | 9 | 3 | 7 |
| toolVSS-names · edits | 108 | 56 | 26 | 20 | 20 | 9 | 12 | 9 | 3 | 5 |
| toolVSS-names · colour | 66 | 34 | 13 | 12 | 12 | 9 | 12 | 9 | 3 | 5 |
| toolVSS-names · arrow | 42 | 22 | 13 | 8 | 8 | 0 | 0 | 0 | 0 | 0 |
| toolVSS-names · inspect | 18 | 5 | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| wireVSS-names · targeted | 126 | 71 | 36 | 28 | 28 | 18 | 21 | 14 | 10 | 18 |
| wireVSS-names · edits | 108 | 62 | 29 | 28 | 28 | 18 | 21 | 14 | 10 | 15 |
| wireVSS-names · colour | 66 | 38 | 18 | 17 | 17 | 10 | 15 | 8 | 5 | 10 |
| wireVSS-names · arrow | 42 | 24 | 11 | 11 | 11 | 8 | 6 | 6 | 5 | 5 |
| wireVSS-names · inspect | 18 | 9 | 7 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| toolVSS-lookup · targeted | 126 | 119 | 60 | 41 | 38 | 29 | 33 | 29 | 28 | 28 |
| toolVSS-lookup · edits | 108 | 101 | 46 | 27 | 24 | 15 | 19 | 15 | 14 | 14 |
| toolVSS-lookup · colour | 66 | 59 | 15 | 13 | 13 | 9 | 13 | 9 | 9 | 9 |
| toolVSS-lookup · arrow | 42 | 42 | 31 | 14 | 11 | 6 | 6 | 6 | 5 | 5 |
| toolVSS-lookup · inspect | 18 | 18 | 14 | 14 | 14 | 14 | 14 | 14 | 14 | 14 |
| wireVSS-lookup · targeted | 126 | 117 | 70 | 55 | 54 | 41 | 47 | 40 | 36 | 36 |
| wireVSS-lookup · edits | 108 | 99 | 58 | 43 | 42 | 29 | 35 | 28 | 24 | 24 |
| wireVSS-lookup · colour | 66 | 57 | 26 | 20 | 20 | 14 | 16 | 13 | 13 | 13 |
| wireVSS-lookup · arrow | 42 | 42 | 32 | 23 | 22 | 15 | 19 | 15 | 11 | 11 |
| wireVSS-lookup · inspect | 18 | 18 | 12 | 12 | 12 | 12 | 12 | 12 | 12 | 12 |

| Arrow first | Rows | Source first | Both labels first | Same endpoint twice after both | Right endpoints after both | Committed arrow after both |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS-names | 42 | 13 | 1 | 1 | 0 | 0 |
| wireVSS-names | 42 | 11 | 6 | 0 | 6 | 6 |
| toolVSS-lookup | 42 | 31 | 14 | 7 | 6 | 6 |
| wireVSS-lookup | 42 | 32 | 21 | 2 | 19 | 15 |

### Initial label by category

Each label category has 21 targeted rows from seven roots. Cells give the exact first label count followed by all final passes, including those with other plans.

| Run | exact | two-word | shared-stem | code | invented | near-spelling |
|---|---:|---:|---:|---:|---:|---:|
| toolVSS-names | 6 · 2 | 0 · 2 | 3 · 0 | 4 · 0 | 5 · 0 | 11 · 3 |
| wireVSS-names | 5 · 4 | 3 · 2 | 7 · 0 | 9 · 0 | 6 · 6 | 6 · 6 |
| toolVSS-lookup | 13 · 6 | 1 · 0 | 11 · 2 | 12 · 5 | 9 · 9 | 14 · 6 |
| wireVSS-lookup | 13 · 8 | 4 · 0 | 8 · 0 | 13 · 8 | 15 · 10 | 17 · 10 |

## Two and three requested actions

Each comparison drops only draw-find. An unexpected clarification, acknowledgement or other operation remains in the sequence. “Count” requires the same number of remaining calls as goals. “Operations” requires the same ordered tool names. “Types” also checks the property of every colour edit. “Args” checks every typed argument. “Every label” separately requires the complete sequence of lookup arguments in goal order, including each arrow destination. “Goals” counts individual archived successes. A rejected transaction receives no partial credit.

| Run · goals | Rows | Count | Operations | Types | Args | Every label | Goals | Pass |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-names · 2 | 42 | 10 | 0 | 0 | 0 | 0 | 10/84 | 0 |
| toolVSS-names · 3 | 30 | 4 | 0 | 0 | 0 | 0 | 7/90 | 0 |
| wireVSS-names · 2 | 42 | 19 | 8 | 8 | 2 | 0 | 21/84 | 2 |
| wireVSS-names · 3 | 30 | 3 | 0 | 0 | 0 | 0 | 7/90 | 0 |
| toolVSS-lookup · 2 | 42 | 11 | 6 | 6 | 5 | 6 | 14/84 | 5 |
| toolVSS-lookup · 3 | 30 | 0 | 0 | 0 | 0 | 0 | 1/90 | 0 |
| wireVSS-lookup · 2 | 42 | 19 | 15 | 13 | 10 | 14 | 25/84 | 10 |
| wireVSS-lookup · 3 | 30 | 1 | 1 | 0 | 0 | 0 | 3/90 | 0 |

### Variants and consistency

Each variant repeats the same 48 roots. Swapped changes names while permuted changes storage order. “All three” counts only roots meeting the named condition on every variant. Each variant has 42 requests that need a target and 24 requests with multiple edits.

| Run | Whole /42 | Node after whole | Targeted pass /42 | Count /14 | Types /14 | Two pass /14 | Count /10 | Types /10 | Three pass /10 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| toolVSS-names · original | 10 | 7 | 3 | 3 | 0 | 0 | 1 | 0 | 0 |
| toolVSS-names · swapped | 9 | 6 | 1 | 4 | 0 | 0 | 1 | 0 | 0 |
| toolVSS-names · permuted | 10 | 7 | 3 | 3 | 0 | 0 | 2 | 0 | 0 |
| toolVSS-names · all three | 7 | 4 | 1 | 2 | 0 | 0 | 0 | 0 | 0 |
| wireVSS-names · original | 11 | 9 | 6 | 8 | 3 | 1 | 1 | 0 | 0 |
| wireVSS-names · swapped | 14 | 10 | 6 | 5 | 2 | 0 | 1 | 0 | 0 |
| wireVSS-names · permuted | 11 | 9 | 6 | 6 | 3 | 1 | 1 | 0 | 0 |
| wireVSS-names · all three | 7 | 5 | 4 | 4 | 2 | 0 | 0 | 0 | 0 |
| toolVSS-lookup · original | 20 | 13 | 10 | 3 | 2 | 2 | 0 | 0 | 0 |
| toolVSS-lookup · swapped | 20 | 12 | 8 | 5 | 2 | 1 | 0 | 0 | 0 |
| toolVSS-lookup · permuted | 20 | 13 | 10 | 3 | 2 | 2 | 0 | 0 | 0 |
| toolVSS-lookup · all three | 16 | 9 | 8 | 3 | 2 | 1 | 0 | 0 | 0 |
| wireVSS-lookup · original | 22 | 17 | 11 | 7 | 4 | 3 | 0 | 0 | 0 |
| wireVSS-lookup · swapped | 24 | 19 | 13 | 5 | 5 | 4 | 1 | 0 | 0 |
| wireVSS-lookup · permuted | 24 | 18 | 12 | 7 | 4 | 3 | 0 | 0 | 0 |
| wireVSS-lookup · all three | 19 | 14 | 10 | 5 | 4 | 3 | 0 | 0 | 0 |

## Where requests are lost

**toolVSS-lookup** · With the vocabulary extension, 9 of 38 edits and 12 of 18 clarifications succeeded. Among the 108 named edits, 62 missed the exact first label. Of the 46 with a correct first label, 19 omitted or chose the wrong first action and 8 used incorrect arguments. Another 4 did not commit the correct first effect. 6 of 72 multi-action requests produced the expected ordered action kinds, even before checking targets and values. Among 14 requests that opened with both intended arrow labels, 7 used the same node twice in the first arrow call.

**wireVSS-lookup** · With the vocabulary extension, 11 of 38 edits and 9 of 18 clarifications succeeded. Among the 108 named edits, 50 missed the exact first label. Of the 58 with a correct first label, 15 omitted or chose the wrong first action and 8 used incorrect arguments. Another 7 did not commit the correct first effect. 13 of 72 multi-action requests produced the expected ordered action kinds, even before checking targets and values. Among 21 requests that opened with both intended arrow labels, 2 used the same node twice in the first arrow call.

## What could inflate the apparent gain

A correct clarification raises the 56-board total without adding a successful edit. An exact first arrow source can coexist with a wrong destination. The transfer rows repeat 48 underlying requests. Changes in storage order or names can expose fragile choices, but these repetitions are dependent observations. The archived first query proves which argument was passed. Correct selection of that argument alone does not establish how the model used the lookup result.

## Examples from the archived calls

First original row matching each failure for each new model in archive order. These examples illustrate different failure points. They are visible development material.

**Incomplete name** · toolVSS-lookup · transfer41-10-original

> What shape did we use for Avery Square?

Lookup arguments in order were `Square`. Other calls were `tool.draw-ask(issue.target)`.

**Right first name, wrong action** · toolVSS-lookup · transfer41-02-original

> How about an arrow starting at Cagliari and ending at Tarragona?

Lookup arguments in order were `Cagliari`. Other calls were `tool.draw-ask-link(issue.to, Cagliari)`.

**Both endpoint labels supplied, wrong arrow** · toolVSS-lookup · transfer41-19-original

> Can we start an arrow at Juniper Retake? It should point to Juniper Rental.

Lookup arguments in order were `Juniper Retake → Juniper Rental`. Other calls were `tool.draw-arrow(Juniper Rental, Juniper Rental)`. The executor reported “Two different nodes required”.

**Right first edit, transaction failed** · toolVSS-lookup · transfer41-48-original

> Could we have Trevonnae in blue, an arrow from Trevanna to Trevalle, and Trevonn in purple?

Lookup arguments in order were `Trevonnae → Trevanna → Trevalle`. Other calls were `tool.draw-set(Trevonnae, p.colour, blue) → tool.draw-arrow(Trevanna, Trevanna)`. The executor reported “Two different nodes required”.

**Incomplete name** · wireVSS-lookup · transfer41-10-original

> What shape did we use for Avery Square?

Lookup arguments in order were `Square`. Other calls were `tool.draw-ask(issue.target)`.

**Right first name, wrong action** · wireVSS-lookup · transfer41-11-original

> I want people to walk from Eldon Pier to Huxley House. Can you show that with an arrow?

Lookup arguments in order were `Eldon Pier`. Other calls were `tool.draw-set(Eldon Pier, p.size, Huxley House)`. The executor reported “Cannot set size to Huxley House on Eldon Pier”.

**Both endpoint labels supplied, wrong arrow** · wireVSS-lookup · transfer41-28-original

> Add a one-way connection going from ZV7217 to ZV7202.

Lookup arguments in order were `ZV7217 → ZV7202`. Other calls were `tool.draw-arrow(ZV7202, ZV7202)`. The executor reported “Two different nodes required”.

**Right first edit, transaction failed** · wireVSS-lookup · transfer41-06-original

> Draw a line with an arrowhead from Salzburg to Luneburg. Odense should be blue as well.

Lookup arguments in order were `Salzburg → Luneburg → Odense`. Other calls were `tool.draw-arrow(Salzburg, Luneburg) → tool.draw-set(Odense, p.size, blue)`. The executor reported “Cannot set size to blue on Odense”.

## Reproduction

Run `python3 -B tools/simulation/lookup41/diagnosis.py` from wireVM-webmeet. The [aggregate report](diagnosis.json) includes source hashes, category breakdowns and per-variant counts. The [per-request diagnostics](diagnosis.jsonl.gz) join each fixture ID with its typed actions. Actual calls, boards and decisions remain in the source archives.

- toolVSS-names · [cases](toolVSS-names-cases.jsonl.gz) · [transfer](toolVSS-names-transfer.jsonl.gz)
- wireVSS-names · [cases](wireVSS-names-cases.jsonl.gz) · [transfer](wireVSS-names-transfer.jsonl.gz)
- toolVSS-lookup · [cases](toolVSS-lookup-cases.jsonl.gz) · [transfer](toolVSS-lookup-transfer.jsonl.gz)
- wireVSS-lookup · [cases](wireVSS-lookup-cases.jsonl.gz) · [transfer](wireVSS-lookup-transfer.jsonl.gz)
