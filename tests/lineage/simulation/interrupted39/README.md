# Interrupted profile replies, training data only

The frozen source assignment is in sop-llm-dataset commit `65dc46da` under `datasets/common/simulation/batches/interrupted39`. The [replay scripts](../../../../tools/simulation/interrupted39/) use archived training utterances and their recorded syntax, with no development or sealed inputs. No VSS policy chose these calls and no training was run.

| Stage | pworker job | Input | Result |
|---|---|---|---|
| Real executor replay on CPU | `gpu-75b90ba56d04` | All 4,270 assignments in original parent order | 4,270 committed, zero rejected |
| CPU tensor packing | `gpu-00b207d83f7d` | Ordered replay streams | See [summary](summary.json) |

The reply reader is rVSS `23342f01014c631b3e9fc6275711ea44344f70e47f6b5e6bf7aa76facdc66f1c`. Replay uses the shared input4 policy interface without weights, retains all 54 questions and gives the original first axis priority to break ties. The same real node action can appear in several assignments. The recorded original answer, requested-axis score, refusal status and next question remain unchanged. The intervening visitor request, its actual spoken response and the updated board are context. The supervision is the final reply only.

| Original answer type | Rows | Per axis, across all 54 | Final operations |
|---|---:|---:|---|
| Inferred | 2,118 | 37–40 | Close answered, infer, ask, STOP |
| No evidence | 1,720 | 30–32 | Close answered, ask, STOP |
| Refusal | 432 | 8 | Close declined, ask to switch, STOP |

[Receipts](receipts.jsonl.gz) align one-to-one with the assignment manifest by ID. Each accepted receipt records digests of the actual prior exchange, all response readings, the board and interview snapshots, the original answer and labels, the packed sequence of decisions and the complete encoded row. All 4,270 rows match the parent message, syntax and action digests in source order. The final turns contain 4,249 distinct visitor messages with 4,248 distinct SOP readings. One row is one new context for an existing answer. The 429 drawing donors contain 282 distinct spoken drawing responses.

The intervention always creates one node from an empty board. It does not cover edits of an already populated board. A successful replay verifies the tools and pointers. It gives no evidence yet that either trained policy will perform better.
