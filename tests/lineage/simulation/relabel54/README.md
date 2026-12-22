# One training path for existing objects

This continuation starts from each mass38-lookup checkpoint. A previous fit can still influence the weights. No new texts or language models were used. The changes affect supervised training targets. Inference has no access to this code or the intended object. The learned policy may still point directly or choose the wrong object.

## What was counted

[before.json](before.json) counts the object arguments in the actual packed targets of 65 sources. A slot is an existing reference if the target lies in the world prefix and its type is node, edge or group. An object created earlier within this request keeps its original handle. A revision, a selection and an issue are different types. A single arrow can account for two references.

[receipts.json](receipts.json) covers 77,135 previously labelled examples. Their existing find results have an unambiguous object for every one of 143,532 object references. Extra searches can lead to a question. These rows retain their original weights. [schedule.json](schedule.json) identifies the sole selected representation per source and reports every omitted row by reason. The 6,562 omitted requests remain in the original data. The 127,525 requests used per epoch include 185,790 references resolved by a prior lookup, 37,215 newly inserted searches and 127,525 STOP decisions. The two legacy frame operations absent in the parent remain absent.

* For a pre-existing object, prefer an entire matching label, then the longest available value resolving uniquely to the assigned object in the strict tool. Exclude values serving another role. No substring is synthesized. This establishes a legal route to the object. An accidentally matching attribute may still be a poor linguistic description.
* Where several edits can change later reference meanings, search the original board first. IDs of later revisions and selections are rebound by the producing call and ordered output. A found object is addressed by the same typed handle that the executor returns. No alternate direct label is trained in the continuation.
* Commit the proposed plan through the real executor. Compare the durable scene, editor and interview state, response and next question with the original. In particular, some clarification requests acquire different candidates after a search. Omit those requests. Other omissions include missing descriptions, ambiguous lookups and incompatible candidate types.
* [history.json](history.json) checks the boundaries, speaker and syntax types of earlier turns in the packed arrays before the first decision. It counts existing spoken replies, including initial questions. It cannot assess the linguistic quality of a reading. Earlier packs keep their historical projection and initial scene in this comparison. In particular the existence of a layout wire is still correlated with the source.

## Reproduction

Use the existing materialized sources behind the balanced45 schedule and response48 live manifest. Run [the scripts](../../../../tools/simulation/relabel54) via pworker from the repository root. Run scan.py then receipts.py. Run pack.py with an empty runs/relabel54 folder, a lane index from zero to three and a lane count of four. Repeat with RELABEL54=bind and runs/bound54 for the multi-call sources. Keep the nominal arm for the other sources. The initial attempts at the root of this directory used a different span projection and failed input alignment. They are preserved for diagnosis. The nominal arm alone also missed later selection and revision IDs. Only the schedule selects the final packs.

Run the product38 menu and inventory checks followed by schedule.py and history.py. The training job is [relabel54](../../../../tools/simulation/mass38/pworker/relabel54.md) for each mode. Both use three passes, seed 731, the same source order and the original plan weights for the lookup packs. The separate score weights for profile-infer and profile-observe are inherited from mass38. Mode choice is independent of test data. [Worker receipts](prepare-jobs.json) include failed attempts. The two failed full-suite runs found stale review inventories for the approved vocabulary and Unicode token pattern. The third passed after the inventories were synchronized. No scoring condition changed.

## Results after fitting

The two [fit](fit-toolVSS.json) [receipts](fit-wireVSS.json) identify the pworker jobs. The complete schedule was used three times for each policy. The [inventory](../mass38/relabel54.json) and [typed signatures](../mass38/relabel54.tsv.gz) describe actual exposure. The change puts searches between edits. Only 2,181 of 10,703 adjacent typed pair signatures occur, down from 2,276 in the parent. This counts adjacency, not the ability to express a plan. Two legacy frame operations remain absent. No new material was created for the evaluation.

The visible transfer panel is 48 requests, each with three board or naming variants. Outcomes are dependent within a family. The raw [toolVSS](../lookup41/toolVSS-relabel54-transfer.jsonl.gz) and [wireVSS](../lookup41/wireVSS-relabel54-transfer.jsonl.gz) runs include decisions, final effects and goal flags. [Per-position counts](goals.json) preserve the frozen rule. If the executor fails or a question remains pending, the request receives no subgoal credit. A complete success also requires the full expected scene. Recount with python3 -B tools/simulation/relabel54/goals.py. Each bit in a combination follows the order in the fixture.

| Policy | One goal, 72 | Two goals, 42 | Three goals, 30 | Complete, 144 | Goals credited, 246 |
| --- | ---: | ---: | ---: | ---: | ---: |
| toolVSS | 49 | 10 | 0 | 59 | 90 |
| wireVSS | 47 | 10 | 1 | 58 | 89 |

On three-goal messages the individual counts in order are 7, 2 and 5 for toolVSS, and 6, 3 and 4 for wireVSS. Goal types and positions vary together here. This cannot establish a memory or positional defect. The separate 56-request [toolVSS](../lookup41/toolVSS-relabel54-cases.json) and [wireVSS](../lookup41/wireVSS-relabel54-cases.json) lookup diagnostic uses two books. Only the base book is the ordinary setting. Its final counts are 13 and 12. The experimental extended book yields 33 and 29. Those results are not pooled with the transfer cases.

[Operation counts](operations.json) use the visible fixture's typed goal list. Run python3 -B tools/simulation/relabel54/operations.py to reproduce them. For each requested action, count one emitted call of the matching type, at most once per call. This diagnostic ignores arguments, order, extra calls, errors and pending questions. A draw-set counts even if it selects the wrong property. The original score remains unchanged. Both policies emit all required operation types with enough repetitions on 10 of 30 triple requests. Of these, toolVSS completes none and wireVSS completes one.
