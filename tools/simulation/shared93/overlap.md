# Shared syntax in development circuits

The [shared93 projector](project.mjs) starts with the existing [3a circuits](../../../models/common/circuits.mjs). It receives the syntax wires and their reader-supplied coordinates. The only choices it makes concern the grouping of those wires. No board, user message string, editor menu or expected effect is supplied to the projection.

## What is shared

The projector follows ownership from clauses to their dependents and from each relation's source to its target. A reference that two roots need is retained by both. A shared governor may carry modifiers before, between or after its branches. Coordinated complements keep their original governor. Repeated complements and relations can also separate when the reader marks their boundary and the group contains an internal clause or relation.

An unattached fragment carrying only modifiers cannot justify a request on its own. It goes to each potential owner. A relation explicitly marked as ambiguous brings both endpoints and their required references. If a source coordinate represents several wires, the projection keeps those wires together. A previous ellipsis expansion keeps the original inherited material. Nested splits operate only on material unique to one branch, avoiding repeated expansion of a shared prefix.

Copying context does have a risk. The policy may treat a shared phrase as an instruction twice. Counts of matching author boundaries cannot establish that the model performed the right operations.

## Visible development data, 22 December 2026

The three suites were inspected during development. The author of this audit also wrote the independent suite. The [summary](overlap-2026-12-22.json) and [individual receipts](overlap-2026-12-22.jsonl.gz) refer to the frozen rVSS readings in nlu-demo. A new boundary is matched only against a previously missed author gap. Where shared material intervenes, only the first coordinate of the next distinct branch can match. Each requested boundary earns credit at most once.

| Suite | Subcircuits before → after | Missed before → after | Extra before → after | Aligned messages before → after | Gained / lost alignment |
|---|---:|---:|---:|---:|---:|
| Independent | 275 → 300 | 31 → 13 | 14 → 21 | 69 → 76 | 10 / 3 |
| Dependent | 270 → 290 | 36 → 18 | 24 → 26 | 56 → 63 | 9 / 2 |
| Controls | 190 → 199 | 0 → 0 | 90 → 99 | 24 → 20 | 0 / 4 |

Of 4,212 original wires, 146 appeared in more than one unit across 43 messages. They accounted for 182 additional wire occurrences. Seven wires were unattached. All original wire IDs occur in the units or their recorded joins. The audit validates each unit against the syntax v3 schema and checks references, source order, retention of ellipsis, and invariance of the proposed boundaries after redacting every lexical string.

The broader split recovers 30 of the 50 gaps where 3a found fewer than two finite clause anchors. It still leaves 31 missed gaps overall. Repeated relations alone account for seven additional false cuts and four recovered gaps. None of these 300 readings has an explicit ambiguous attachment, a dependent shared by independent roots, or an out-of-order dependent crossing a root. The five typed fixtures in the summary exercise these cases, a detached modifier and a trailing governor. They are excluded from all table counts.

## Execution on the same messages

The [offline comparison](effects-overlap.mjs) checks the two archived worker results in nlu-demo under `benchmarks/webmeet/results/context/decomposition90/order74/{components,shared93}`. Both used wireVSS order74 and the same reader, tool settings and grader. Of 644 requested effects the baseline achieved 401 and the shared projection achieved 397. Eleven effects were gained and 15 lost. Clean exact results stayed at 109 of 300, with six gains and six losses. Messages with unwanted changes fell from 66 to 64. The 789 projected parts produced 787 recorded steps because dependent-059 ended in a rejected reading and returned zero recorded steps. The failure remains in the totals.

Grouping after the run shows why the boundary count alone is insufficient. On 26 messages where every new cut matched, the model gained seven effects and lost ten. On 16 where every new cut missed, it gained three and lost five. Two messages changed only through sharing unattached context, gaining one effect. All 256 remaining messages kept the same calls and outcomes. The two context-only cases are too few to establish a benefit.

## Verification

From wireVM-webmeet run `node tools/simulation/shared93/audit-overlap.mjs`. This checks the dated receipts byte for byte without loading any model. Run `node tools/simulation/shared93/effects-overlap.mjs` to reproduce the paired counts, case IDs and hashes from the worker archives.

For a separate execution comparison, register the following job through pworker from nlu-demo for each of independent, dependent and controls.

```sh
node benchmarks/webmeet/scripts/context/decomposition90/study93.mjs order74 "$SUITE" shared93
```

Compare with the components control using the same weights, reader, tool parameters and grader. In the execution records inspect both newly satisfied effects and unwanted changes. The full-message context and opt-in lookup experiments are separate conditions.
