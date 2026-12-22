# Training record

Every record here was used in training or in the earlier design work. The [pool](pool.json) combines the exact 1,874 original examples with 1,505 admitted balanced requests. All 429 admitted add/edit sibling pairs stayed together. See the [group ledger](groups.jsonl), [encoded trace](input1.jsonl) and [supplement labels](supplement.slots.jsonl). The combined schedule contains 4,188 object slots with 27,658 pairwise comparisons. It is identical for both architectures.

| Frozen input 1 parent | Training alternatives ranked below the label before | After fitting | JavaScript score probes | Compact result |
| --- | ---: | ---: | ---: | --- |
| toolVSS sum | 19,449 | 25,646 | [23](toolVSS-balancedPointer34-linked.parity.json) | [Recorded fit](../../../../models/toolVSS/weights/candidates/balancedPointer34/toolVSS-balancedPointer34-linked.json) |
| wireVSS copied | 18,619 | 25,657 | [23](wireVSS-balancedPointer34-linked.parity.json) | [Recorded fit](../../../../models/wireVSS/weights/candidates/balancedPointer34/wireVSS-balancedPointer34-linked.json) |

These counts can flatter the model. They measure fitting the training labels after providing the correct operation and all preceding choices. A single command contributes several correlated comparisons and can still fail if one competitor ranks higher. Use the [balanced34 comparison](../balanced34/) for later evaluation.

The first two [pworker attempts](jobs.json) stopped at metadata serialization because the trainer lacked a Path import. Both complete reruns used the same preparation, objective and policies after that import was added. Archive reconstruction and JavaScript score checks passed on both pools. See [reproduction instructions](../../../../tools/simulation/balancedPointer34/).
