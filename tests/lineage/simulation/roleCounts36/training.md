# Paired count experiment on the full schedule

The [preflight](coverage.json) verified both directions for every earlier argument position used by objects in this pool. The first position had a higher count for the label in 7,707 comparisons and a lower one in 4,610. For the second position those numbers were 4,455 and 2,529. No earlier use in the third or fourth position occurred. Each exposed count was zero or one. See [all count vectors](counts.jsonl) and the [slot and address ledger](../storyPointer35/slots.jsonl).

The [recount](matched.json) checks that each pair of fits had identical original weights, training assignment, 45,610 ordered comparisons and initial objective. The new projection added eight learned scalar coefficients. These are training rankings under supplied action prefixes.

| Original exchange policy | Initially below label | [Linked](../storyPointer35/training.md) | Counted | JavaScript probes |
| --- | ---: | ---: | ---: | ---: |
| toolVSS sum | 22,396 | 43,541 | [44,256](../../../../models/toolVSS/weights/candidates/roleCounts36/toolVSS-roleCounts36-full.json) | [34](toolVSS-roleCounts36-full.parity.json) |
| wireVSS copied | 22,957 | 42,410 | [44,114](../../../../models/wireVSS/weights/candidates/roleCounts36/wireVSS-roleCounts36-full.json) | [34](wireVSS-roleCounts36-full.parity.json) |

Both fits reached the configured 500 iterations, with nonzero residual gradients. JavaScript independently reconstructed the candidate use counts at all 8,433 slots and checked sampled score differences against Python. Both archived projections reconstruct byte for byte. The [earlier archive check](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/roleCounts36/compatibility.json) replayed 300 previously visible requests under each of four older policies. All 1,200 traces were byte-identical. The [job ledger](jobs.json) also records the nine projection tests and runtime integrity check.

The training counts can flatter the policy. Every score uses a correct earlier history. Many competing addresses belong to the same request, and siblings share earlier turns. A policy's own mistaken choice may affect later slots. The count representation can separate examples without learning their intended roles, and values above one were absent here. Independent full-program evaluation belongs to [stories35](../stories35/).
