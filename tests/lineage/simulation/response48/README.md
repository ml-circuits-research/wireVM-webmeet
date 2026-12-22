# From an authored reply to a live interview example

[Assignments, raw responses and replay records](https://github.com/ml-circuits-research/sop-llm-dataset/tree/bf9875c5/datasets/common/simulation/batches/response48) · [Split registry](../../../../models/splits.json) · [Original pworker jobs](jobs.json) · [Interactive jobs](interactive-jobs.json)

The original training representation used a fixed blank scene. The browser uses initial([]) with an explicit row layout. [The training-side comparison](../lookup41/balanced45/layout-wireVSS.json) found that this one extra wire on a blank scene can change an interview decision. Neither archived policy has been trained on this new batch.

The [overlap audit](exposure.json) checks exact normalized visitor turns on the recorded public panels and prior direct training replies. It excludes two ten-voice greeting parents after developmental overlap. The [interactive replay](../../../../tools/simulation/response48/interactive.mjs) starts a real interactive scene, checks the user and assistant SOP, calls, published results and all committed exchanges against the original. It regenerates positions and targets for each turn. The packer then executes all of them again. No policy selects actions during label verification.

| Original archive manifest | Before overlap check | Interactive targets | With user and assistant history |
|---|---:|---:|---:|
| [Entry](entry.json) | 1,076 | 1,056 | 0 |
| [Neutral](neutral.json) | 534 | 534 | 534 |
| [Refusal](refusal.json) | 539 | 539 | 539 |
| [Inference](infer.json) | 2,672 | 2,672 | 2,672 |

[Interactive input4 digests and labels](interactive.json) contain 4,801 total targets. Only one of the two encodings should be fitted. Each entry is an independent target for profile-ask followed by STOP. For the other three groups the previous question is context. The sole training target is the response to the visitor's second turn. The knowledge of the intended score comes from the original assignment, without independent adjudication of the visitor's actual meaning. These examples cannot establish profile accuracy.
