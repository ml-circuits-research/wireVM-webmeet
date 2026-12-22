# Where the frozen policy incurs loss

Quantized target weights, teacher-forced replay on training only. Every command, argument and STOP is included. The score is a single pointer inside an observation. Weighting matches the training example schedule. Update share averages loss within each original batch in first-pass order, then sums the batches. These are losses at the final weights, not historical gradients or prediction accuracy.

| Policy | Training subset | Decisions | Score choices | All weighted loss | Score loss | Loss share | Update share |
|---|---|---:|---:|---:|---:|---:|---:|
| [toolVSS](toolVSS-target-sum.jsonl) | All | 13972 | 1325 | 8069.77 | 1025.06 | 12.70% | 12.92% |
| [toolVSS](toolVSS-target-sum.jsonl) | Interview | 2855 | 1325 | 7987.60 | 1025.06 | 12.83% | 12.95% |
| [wireVSS](wireVSS-target-copied.jsonl) | All | 13972 | 1325 | 5552.54 | 742.84 | 13.38% | 13.54% |
| [wireVSS](wireVSS-target-copied.jsonl) | Interview | 2855 | 1325 | 5548.91 | 742.84 | 13.39% | 13.54% |

Interview batches contain four examples and rehearsal batches contain up to 32. A high residual loss can mean a choice is hard to learn. It cannot measure the effect of upweighting that choice. The actual test of such a change needs matched retraining.
