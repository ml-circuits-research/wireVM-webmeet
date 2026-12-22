# Whole-menu training and development inventory

[One table for all 71 operations and STOP](menu.tsv) · [Reference methods and match counts](methods.tsv) · [Adjacent calls](adjacent.tsv) · [Graph structures](graphs.tsv) · [Edit structures](edits.tsv) · [Always or never](always-never.tsv)

## Owner decisions and gaps

Of the 71 tool codes, 67 have at least one unmasked training label in the four tables below. The exchange table alone contains those 67. The more recent, targeted training sets each use only five drawing codes. **No capability is proposed for exclusion.** Three enabled operations lack labels in this inventory. One operation is disabled by the current registry.

| Operation | Prefixes with a typed argument available for every slot | Verdict |
|---|---:|---|
| `tool.frame-inverse` | 48,622 | Missing. Keep wanted for finding subjects by a field value. |
| `tool.frame-related` | 48,622 | Missing. Keep wanted for looking up related subjects. |
| `tool.profile-retract` | 5,668 | Missing. Keep wanted for withdrawing a profile observation. |
| `tool.dialog-reply` | 48,622 | [Registry disabled](../product38/menu.json). The owner decides whether this capability should be enabled. Do not train it as an executable goal while it is disabled. |

A typed prefix has at least one wire of each required argument type. This is an upper bound on opportunities. It does not verify distinct endpoints, value ranges, state preconditions or authorization. In particular it cannot override the registry. The 45 drawing operations, two knowledge operations and 20 enabled profile operations with examples still require checks by argument, context and reference method.

Zero cells marked missing, missing evidence or unobserved remain wanted pending contract and executor verification. A role absent from a schema, incompatible object types, and a resolved object with zero matches cannot be required as direct pointer choices. A visitor request with zero or multiple matches is still wanted as a separate clarification or refusal case. A prefix lacking a typed alternative says only that these particular training worlds could not demonstrate the choice. No empty row is a product exclusion. These counts do not authorize a fit.

## What was counted

| Source | Turns | Unmasked calls before STOP | Different tools | How references were recorded |
|---|---:|---:|---:|---|
| Exchange input4 | 9,822 | 19,572 | 67 | No slot annotation used |
| order32 input1, scene order | 1,804 | 2,609 | 5 | Requested way of referring, recorded per message |
| balanced34 input1, extra rows only | 1,505 | 1,505 | 5 | Independent checker agreed on the subject or arrow source |
| stories35 input4, expanded | 2,488 | 9,317 | 5 | No slot annotation |
| Public short-board goals | 300 | 350 | 4 | Unknown |
| Public story goals | 84 | 299 | 7 | Unknown |

Training counts combine recorded tables to find holes. No single model trained on this exact union. We checked matching operation names, argument order and typed domains across the packs. balanced34 begins with the same 1,804 rows as order32, counted once. We exclude the 477 masked `profile-ask` decisions from the exchange menu count. Repeated rows in the underlying packs remain repeated. There are 15,619 STOP decisions. Neither rehearsal nor the alternative label order is pooled a second time.

The two development columns count typed goals independently. They never feed training. The short board uses the order in the frozen effect list. The story panel uses the certified programs. STOP there means an end of a goal. These are requirements of visible cases, without any model prediction. Neither panel records the wording method, so the table leaves all 411 short-board and 318 story object slots unclassified. The short panel contains no node creation, no return after a previous message and no pair with a shared target. The 84 story turns include 80 node additions, several within the same message.

## Reference methods and match counts

[Request tags by action, length and property](properties.tsv) retain the recorded message-level label. [Slot counts](methods.tsv) separate name, position, property, history, selection, other and unknown. The first six have explicit rows for zero, one or several matches. The count is unknown when the method is unknown. This applies to 17,026 training slots. A drawing selection wire is a collection, so this specific direct-pointer count covers only node, edge, group and object slots. Other argument types and STOP are marked inapplicable for this cut.

For a single edit of an existing node, the number of matches is checked against the board before the message. A name compares existing labels. A position checks horizontal coordinates on a single row. A property checks the current colour. The older property instruction did not specify a field. In all 45 single-edit property rows colour is the only unique field among colour, shape and size. We report these as planned property examples, without claiming an independent check of the language. The balanced supplement explicitly classifies the current colour. The exact [slot evidence](reference-slots.jsonl.gz) lists counts for all five fields.

| Assigned primary slot | Name, one match | Position, one match | Property, one match |
|---|---:|---:|---:|
| order32, planned | 838 | 45 | 45 |
| balanced34 extra, checked | 360 | 358 | 358 |

Only 12 of the 558 cells formed by 31 object roles, six named methods and three match counts have a recorded assignment. These are four primary slots with three methods and one match each. No resolved slot has independent evidence here for history, current selection or an ambiguous match. This says nothing about whether those situations occur inside unannotated rows.

The 1,804 order32 message tags split into 1,627 name, 91 position and 86 property. The 1,627 include 71 node creations and 718 pairs. A tag on an entire pair cannot label each slot. In the 41 property-tagged pairs, only 63 of 82 target slots have unique colours, eight more have unique shapes, and 11 have neither. All 72 property-tagged balanced arrows have a unique source colour. **None of their 72 destinations has a unique colour.** The destination method is unknown. This is why one tag is never copied onto all arguments of a message.

## Adjacent calls

The earlier 24 strata split selected examples by position and board size. Here [every previous operation is crossed with every current direct object role](adjacent.tsv), 71 × 31 rows. At each packed prefix the next operation must have an available address of each required type. The role must allow both an address used as an object argument of the immediately preceding call and another eligible address. A newly created node is an output. It does not count as an object argument of the creation call. Each stage and development column gives same / other counts for comparable slots. Zero observations cannot establish an always-or-never rule.

| Observation in training | Rows |
|---|---:|
| Both choices observed | 9 |
| Only the previous object observed | 8 |
| Only another object observed | 10 |
| Both available by type, neither observed | 528 |
| No prefix with both choices here | 90 |
| Previous and current object types disjoint | 130 |
| Previous call has no object input | 1,426 |

The short panel has 0 same and 54 other comparable slots. The story panel has 102 same and 85 other. A single arrow contributes two slots. Counting cases and counting slots answer different questions. The 555 training combinations where both choices are type-available still need executor checks before a full product enumeration.

## Rename and two-call failure patterns

- **Every single rename in order32 targets a rounded medium node with a unique colour**, including 191 named requests out of 237. All 215 added single renames in balanced34 preserve this coincidence. None of those 452 targets has a unique shape or size.
- **All 805 order32 two-call messages refer to disjoint object sets.** The 709 with two single-target edits always change the farther-left node first. It is also earlier in the input object list. The other 96 finish with an arrow. All 238 pairs containing a rename have a name tag, both nodes are rounded and both have unique colours. When rename comes first, all 124 following edits affect another node. The 114 second-position renames always change another node.
- The [alternative order32 labels](alternative-order.tsv) retain disjoint targets in 805 of 805 messages. The farther-left node is still first in 706 of 709, including 236 of 238 pairs with a rename. Changing label order alone barely changes this imbalance.
- Every one of the 290 stories35 rename requests puts rename first and shape second. The expanded table has 141 same-target and 149 other-target cases. All 149 changes to a different node still put the farther-left node first. In the rehearsal table all 290 use different nodes. The expanded table also puts colour then shape on the same target 112 times and on a different target zero times.

[Always or never](always-never.tsv) gives the exact denominator for each recorded condition. [Two-call sequences](two-calls.tsv) keep direction and property separate. The verdict there describes reuse of an object. A creation followed by an arrow has no previous object input. [Underlying flags](facts.jsonl.gz) are keyed by source and row.

[Repeated target labels per turn](target-turns.tsv) use an exact label seen in an earlier row of the same table with the same operation. For renames this is 116 of 475 turns in order32, 34 of 215 in the balanced supplement and 186 of 290 in expanded stories. This counts labels on objects whether or not a visitor actually used the name. It requires all referenced objects for that operation to have existed before the turn. The [per-call counts](name-recurrence.tsv) expose the difference. No sentence inspection is involved.

## Graph and edit structures

The graph and edit columns of [the menu](menu.tsv) show matched structures / applicable structures involving each operation in two existing finite censuses. Other operations are outside these two measurements and remain in the menu.

- [Graph ledger](graphs.tsv) uses the [original blank-board census](../topology36/census.md). With one to five nodes and up to nine node and arrow additions, expanded stories cover 17 of 189 simple directed classes, including 7 of 110 connected ones. Rehearsal covers 3 connected classes. The 14 public story openings cover 11 classes. The short panel has no openings.
- [Edit ledger](edits.tsv) uses the [two-node census](../editPairs36/README.md). Exchange with expanded stories covers all six ordered single structures and 15 of 66 ordered pair structures. The short development panel uses 25 structures across 289 matching turns. Eleven requests involve patterns outside that two-node domain. The story panel uses ten across 12 matching turns. For this comparison we match object relationships on the prepared board, regardless of additional unused nodes. All other turns remain counted in the tool table.

## What could flatter this result

Pooling tables can hide a gap in the particular training run being discussed. A request tag can overstate how often writers followed it. Neither planned tags nor repeated names measure distinct syntax shapes. A role seen once can pass an inventory check without enough variety to teach a policy. The apparent regularities above are hypotheses about possible shortcuts learned from training. They do not show which features a policy actually used. No sealed item was inspected, no text was generated, and no prediction or test score was changed.

## Verification

[Input hashes](inputs.json) pin the packed training artifacts, overlapping cohorts, live registry snapshot, typed goal ledgers and earlier censuses. Keep `wireVM-webmeet`, `nlu-demo` and `sop-llm-dataset` side by side, with the original local training caches and NumPy available. From `wireVM-webmeet`, run the offline check.

```sh
python3 -B tools/simulation/menu36/audit_menu.py
```

The default verifies bytes. `--write` creates missing ledgers while retaining existing outputs.
