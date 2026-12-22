# Does backward supervision improve entire executed diagrams?

## Protocol fixed before fitting

This experiment is additional to the [argument comparison](../fit31/README.md). It changes the full learned operation, pointer and stop policy, keeping the lexical tables fixed. It uses the [backward pilot](../backward31/README.md) only after rejection of unverified directions, missing syntax, impossible calls and any overlap with the 300 visible board commands or the reference pairs. Keep both siblings of a history pair together. Their initial inspection is a genuine past exchange, supplied as context only.

Use the six archived exchange parents (toolVSS sum and wireVSS copied, inputs 1, 5 and 4), their menus, role ordering, syntax and 4096 positions. Retain the default zero fallback for unobserved role codes. For each, use paired seeds 731, 732 and 733 for the data order and sampling. Starting parameters are identical within a parent. These are three repetitions of fine-tuning, not three separately pretrained backbones.

* **replay** learns from more of the existing drawing rehearsal. For each new request replace its loss with an existing drawing turn of equal call count. Randomly sample with replacement from the original rehearsal section without an open interview. A row must have only draw calls followed by STOP. No grouping by specific target, word or named operation.
* **backward** learns from every verified new training turn. Count the number of distinct diagrams and the weight of paired histories. Input 1 cannot distinguish two histories with identical world and request. This is an intentional test of conflicting labels.
* Match every training batch in step count and optimizer updates. Interleave identical rehearsal of other original exchanges in both arms. Use only complete operation labels from the original mask. Sample as many rehearsal turns per pass as drawing turns. Unit weights. Three passes, batch size 12, norm clipping at 1, AdamW at 0.00015, bfloat16 autocast for both. Keep all final fits, no early choice by development score. Track source hashes, schedule, loss and true elapsed time.

## Evaluation

Run the unchanged ordinary browser policy in Node, in each case from the actual six-node board with no history. Keep every prediction. Primary comparison per architecture and input is the paired change in exact effects on all 300 inspected requests. Report the unchanged parent, both fine-tunes, single commands separately from two-edit commands, accepted commands, operation and endpoint selection, wins and losses. Preserve all seeds and the paired difference across seeds. Use whole case resampling paired across treatments, and separately report training variability. No claims of sealed or human evaluation.

Run the fixed references31 pairs for all candidates including the end-to-end control. Check the non-drawing regressions on input 1 with the 246 Knowledge conversations and the 108 interruptions for both architectures and all seeds. Score a completed conversation by the same historical grader. If resource limits interrupt a run, keep partial logs and resume only missing work. Report any missing check. No post hoc selection by panel, changes to deployment, or credit for a supplied call or hidden gold prefix.
