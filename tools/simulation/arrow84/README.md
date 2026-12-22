# How much of order74 teaches arrow direction?

This is an offline recount of the 189,560 training rows scheduled for wireVSS order74 and the existing 65 visible single-arrow requests with parameter corrections off. The [training schedule](../../../tests/lineage/simulation/order74/schedule.json) and the original outcomes are unchanged. This is development evidence. There is no new inference, human rating or hidden set here.

**Prioritize selection and direction expressed in different sentence orders.** Of 7,584 training rows with exactly two searches followed by one arrow, an initial board was recoverable for 7,256. Just one of those uses the selected node as its source. None use it as the destination. In the visible panel, 15 of 65 explicitly require selection. The other 328 training rows have unknown initial selection.

## Counts from the packed targets

All 96 input4 packs passed the trace, row count, split, positive-loss operation and STOP checks. The census counts one pass. Training repeated the schedule three times. A row can have several arrows. Nonpositive mask entries are ignored.

| Active program | Rows | Arrow calls | Distinct known parent IDs | Distinct known messages |
|---|---:|---:|---:|---:|
| Exactly find, find, arrow, STOP | 7,584 | 7,584 | 1,807 | 7,226 |
| One arrow in any other program | 18,353 | 18,353 | 3,495 | 18,008 |
| Two or more arrows | 3,660 | 8,071 | 588 | 3,603 |
| Total | 29,597 | 34,008 | | |

Eight of the middle rows have one extra find after the arrow. The remaining 18,345 also teach other operations. Multi-arrow programs include 3,063 with two arrows, 443 with three and 154 with four. Only 203 consist entirely of finds and arrows. Their 34 recorded parents include 139 messages attributed to model or agent writers, 35 scripted messages and 29 from older data with unknown writers. Just 65 of the 203 reuse an endpoint. All 65 are legacy examples, including 36 attributed to Opus from five parents and 29 lacking parent and board metadata. There are no pure three-arrow or four-arrow examples that reuse a node.

## Diversity of the 7,584 isolated arrows

| Origin | Rows |
|---|---:|
| New contrast G | 2,357 |
| Near-name boards in neighbours and neighbours45 | 2,772 |
| Single plans and plans45 | 1,232 |
| Relative | 71 |
| Composition60 | 6 |
| Earlier packs | 1,146 |

Recorded writers cover 5,069 rows from model or agent authors, 2,187 from codex-grammar and 328 from unknown authors. The model or agent total includes 4,180 credited to Opus across its recorded identifiers. Author attribution does not establish that the label follows from the visitor's words. For 4,081 rows the archived lookup receipts directly confirm both endpoints in source and destination order. For 2,357 more, G's assigned hint object IDs agree with the ordered endpoints. Those assignments do not contain the historical search results. All 7,584 have distinct typed endpoint IDs and a matching program digest.

The 7,256 known boards yield 4,306 unique object lists and 5,463 distinct combinations of board, focus and directed endpoints. Both directions occur on the same board and selection for 1,157 unordered pairs. This is a useful existing control. The text counts collapse whitespace and case. Across the 6,104 rows where both exact query sequences have distinct first positions in recorded SOP source order, masking those sequences with a common placeholder leaves 1,199 distinct token sequences. Repeated phrasing and relabelled boards can inflate the impression of diversity.

## Contrast with the 65 requests

| Measurable property | Training with one isolated arrow | Visible requests |
|---|---:|---:|
| Three or more SOP clause wires | 350 / 7,582 | 23 / 65 |
| Both full node names found in SOP source order | 686 / 6,438 | 39 / 65 |
| Of these, source name first | 580 / 686 | 18 / 39 |
| Of these, destination name first | 106 / 686 | 21 / 39 |
| Selected node is a requested endpoint | 1 / 7,256 | 15 / 65 |

Source order uses exact, contiguous case-folded values from the stored SOP reading. A split code, a different spelling or an attribute instead of a name can all miss this check. An absent literal match does not imply a bad label. The name counts include one selection request that also mentions both names. Independently, the two actual query arguments in training appear source first on 5,494 rows and destination first on 610. Order is unresolved for 334, missing for 1,146. All 106 name matches with the destination first come from G.

A narrower comparison uses the panel's three to six nodes, no selection, no history, both exact names in SOP source order and a model or agent writer. This leaves **179 messages on 106 distinct object lists from 82 parents**, including 137 with source first and 42 with destination first. This slice measures support for named commands and excludes valid attribute-based requests. It is not a pass rate.

| Public category | Correct board | Reversed | Same endpoint twice | No arrow | SOP class sequence seen | Also matching name count, order and selection class |
|---|---:|---:|---:|---:|---:|---:|
| Source first | 7 / 25 | 2 | 1 | 15 | 10 | 6 |
| Destination first | 5 / 25 | 2 | 2 | 16 | 11 | 3 |
| Selection | 3 / 15 | 0 | 0 | 12 | 7 | 0 |

The ordered SOP class sequence is the list of wire types with all values and pointers omitted. It is deliberately coarse. Matching the sequence is neither necessary nor sufficient for understanding. Eight of 28 requests with a matching sequence passed, as did seven of 37 without one. None of the 65 texts matched a known normalized message in the arrow and clarification rows audited here. This is not a complete leakage test for the rest of the schedule.

## Why ask instead of drawing?

Of all programs, 27,064 begin with two finds, including 12,842 that next select an arrow. Exactly 8,652 are find, ask, STOP. Their summed row weights are 17,030.38, compared with 8,207.35 for find, find, arrow, STOP. These are row weights, without multiplying by program length.

The apparent negative examples differ in intent. Of the 8,652, the 8,647 with a linked plan ask about another operation. The searches found 4,575 ambiguous targets and 4,072 missing ones. Five lack an intent and result. There are also 40 find, ask-link rows. The 134 find, find, ask rows all belong to arrow plans where the source was found and the destination was ambiguous (68) or missing (66).

On the 65 free requests, 12 predictions were precisely find, ask. Ten followed a failed or ambiguous lookup. Two followed a successful lookup. Four predictions were precisely find, find, ask, including three with a missing second result. Within the 15 selection requests, all nine clarifications follow at least one missing or ambiguous result. This points to a problem before the decision to ask. Suppressing clarification would leave the unidentified endpoint unresolved.

## Training changes worth isolating

1. Start with paired board selections. Keep the same objects and user request, vary only the selected object, train it as either source or destination, and include the missing-selection control. Record the two lookup results and the directed edge through the real executor.
2. Keep G's direction contrasts. Add independently written destination-first requests, longer explanations and references across clauses. Vary which endpoint is named and which is described. Use actual SOP readings to audit which complete hints were available.
3. Add chains, fan-in and fan-out where successive arrows reuse a node. Measure exact direction, extra edges and the first failure separately on newly reserved families. Avoid transferring wording from this panel into training.

## Reproduction and boundaries

Run `python3 -B tools/simulation/arrow84/audit.py` in wireVM-webmeet with the visible local training packs and sibling repositories present. The script verifies all pack traces, checks packed digests where supplied, and compares the active operation totals to the archived schedule. It reads the typed plan behind each counted arrow and clarification, plus original metadata where available. No external packages are required.

The [machine report](../../../tests/lineage/simulation/arrow84/summary.json) and [compressed row ledger](../../../tests/lineage/simulation/arrow84/observations.json.gz) preserve pack names, zero-based row indices, operation sequences, weights, provenance, distinctions between unknown and absent metadata, and the visible cases. Use `python3 -B tools/simulation/arrow84/audit.py --from-ledger` to verify the aggregate when the local training packs are unavailable.

The original panel and logs are in nlu-demo under `benchmarks/webmeet/{cases/context/parameters79,results/context/parameters79/order74/off}`. The archive SHA-256 is `8220e1b6ab3a43d53ee602a001b4609b36d30a99a1806f6cdaef1dc7b6671048`. The eight private pairs39 scene copies were left unopened. The public accepted pairs archive supplied matching IDs and original typed calls. Legacy exchanges have syntax hashes but lack structured scenes and writers. Exact unique syntax joins recovered the earlier rehearsal text where possible. Seven arrow rows lack recoverable text, including two isolated arrows. Unknowns are excluded only from the corresponding metadata comparisons.
