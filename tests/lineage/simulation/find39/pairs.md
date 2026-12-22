# The pairs continuation on the same 194 questions

The latest wireVSS policy finished 162 of 194 colour-referenced edits autonomously. Its query parent finished 39. The latest toolVSS finished 140 compared with 69 for its query parent. These are visible development examples designed to measure one kind of reference.

The [unchanged assessment](README.md) measures complete autonomous results separately from the next decision given a correct lookup. It keeps only the 194 requests with a reachable lookup out of 200 assigned requests in 25 families. The filtered six are excluded from both comparisons. No model receives the expected first call during the autonomous run.

## Autonomous boards

| Policy | Stage | Exact first lookup | Then correct object | Then exact edit | One target | Arrow | All boards |
|---|---|---:|---:|---:|---:|---:|---:|
| toolVSS | query | 83 | 70 | 51 | 56/154 | 13/40 | 69/194 |
| toolVSS | pairs | 162 | 154 | 132 | 124/154 | 16/40 | 140/194 |
| wireVSS | query | 55 | 37 | 28 | 29/154 | 10/40 | 39/194 |
| wireVSS | pairs | 173 | 172 | 159 | 134/154 | 28/40 | 162/194 |

An exact first lookup is the designated `tool.draw-find` with the right query. The next two columns also require that lookup. The board columns allow any legal plan with the correct final state, no error and no pending action. Matching the same row IDs across stages, toolVSS gained 73 boards and lost 2, with 21 families improving and 4 tying. wireVSS gained 124 boards and lost 1. Each of the 25 families improved.

## Correct lookup supplied to the executor

The tables below give the two policies a real singleton result. Their next choice can fail even when they use the correct object. The last two columns require the second decision to be correct on both the original board and its changed counterpart after two objects exchange colours.

| Policy | Stage | Right role | Right tool and role | Correct effect then stop | Right role twice | Exact edit twice |
|---|---|---:|---:|---:|---:|---:|
| toolVSS | query | 165 | 160 | 137 | 165 | 134 |
| toolVSS | pairs | 183 | 182 | 156 | 183 | 154 |
| wireVSS | query | 128 | 122 | 103 | 128 | 101 |
| wireVSS | pairs | 191 | 188 | 178 | 189 | 176 |

On 40 directed arrows the query finds one endpoint by colour. The other endpoint must be chosen from its name. Each conditional next decision belongs to exactly one category.

| Policy | Stage | Exact arrow | Wrong operation | Wrong named end only | Wrong queried end only | Reversed | Other errors on both ends |
|---|---|---:|---:|---:|---:|---:|---:|
| toolVSS | query | 13 | 0 | 20 | 0 | 1 | 6 |
| toolVSS | pairs | 17 | 0 | 20 | 0 | 1 | 2 |
| wireVSS | query | 16 | 8 | 14 | 0 | 0 | 2 |
| wireVSS | pairs | 30 | 0 | 8 | 1 | 0 | 1 |

[Counts by role](lookup-errors.json) include the joint control, source and destination breakdown and original ledger hashes. Rebuild them with `node tools/simulation/find39/count-errors.mjs`. The count script reads only pre-existing typed decisions, outcomes and grades.

## What could flatter the result

This cohort has a single author model, simple layouts and unique colours. The pairs fits include the other 275 families from the same generator, using the same author and task structure. The 25 scored families were reserved before wording arrived. Their examples are visible for diagnosis. The extra training passes, new kinds of data and 2,195 fresh training rows entered together. A gain on this panel cannot isolate one cause or predict general drawing accuracy. Both architectures use one seed, 731.

## Reproduction

The [launcher](../../../../tools/simulation/find39/candidates.md) ran the same scorer on the same ordered IDs with input4. The actual input files, program hashes, menu, weights and raw result hashes are recorded in the adjacent summaries. The gzip files hold all individual decisions.

| Policy | Pworker | Original board | Exchanged colours |
|---|---|---|---|
| toolVSS pairs | gpu-c5e646f0ae91 | [second](second-development-toolVSS-pairs.jsonl.gz) | [follow](follow-development-toolVSS-pairs.jsonl.gz) |
| wireVSS pairs | gpu-319fa68e85d7 | [second](second-development-wireVSS-pairs.jsonl.gz) | [follow](follow-development-wireVSS-pairs.jsonl.gz) |

The first wireVSS launcher stopped during publication after both scorers finished. It expected the menu in the follow summary, which only records the link to the second summary. The corrected publisher checked the menu in the training receipt and the second summary, verified the link and published the existing follow ledger with `--publish-only`. The decision bytes and both scorers remained unchanged. The earlier query ledgers and job IDs are in [the original comparison](README.md).
