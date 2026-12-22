# Complete initial graph structures

Enumeration is independent of the development cases. Only node and arrow additions are required. Each column of coverage counts distinct directed graph types, ignoring order and names. Repetition cannot add types. See [all labelled trials](graphs.jsonl) and [every class and frequency](classes.jsonl).

| Nodes | Executed | Valid types | Rehearsal | Expanded | Connected types | Rehearsal | Expanded |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1 | 1 | 0 | 0 | 1 | 0 | 0 |
| 2 | 4 | 3 | 0 | 0 | 2 | 0 | 0 |
| 3 | 64 | 16 | 1 | 3 | 13 | 1 | 2 |
| 4 | 1586 | 85 | 1 | 5 | 67 | 1 | 2 |
| 5 | 6196 | 84 | 1 | 9 | 27 | 1 | 3 |
| All | 7851 | 189 | 3 | 17 | 110 | 3 | 7 |

The graph type is only one part of a request. A correct shape with wrong labels still fails. The connected subset ignores direction only for the connectivity check. Absent types need not be equally useful to visitors. No prevalence estimate follows from a uniform count.
