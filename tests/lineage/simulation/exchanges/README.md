# Five inputs, two policies

**Reading the results.** Compare inputs 1, 5 and 4 first. Each receives the actual world. The original plan below used blank positions for inputs 2 and 3. The [amendment before those two fits](#clarification-before-fitting-inputs-2-and-3) supersedes that part of the plan. Neither network reads blanks. Only the executor and the output address mechanism have access to object slots in those two controls. The change to the argument interface limits what their comparison with input 4 can establish.

For example, after a tool asks about optimism the world can carry both the question and its named axis. History carries the spoken question. In input 4 the model receives both. In input 5 it still sees the question in the world. In input 3 it has to infer the axis from the conversation. Every executor applies the predicted calls to the real state. No score or label from the next reply is in the input.

This is a development experiment. Freeze the following comparisons before fitting. Use no evaluation examples, predictions or scores to select checkpoints. The previously published joint100 pair is a different training recipe.

| Input | Current world | Earlier user syntax | Earlier assistant syntax | Current user syntax |
|---|---|---|---|---|
| input1 | yes | no | no | yes |
| input2 | addresses only | yes | no | yes |
| input3 | addresses only | yes | yes | yes |
| input4 | yes | yes | yes | yes |
| input5 | yes | yes | no | yes |

The world includes the editor state and the profile SOP records, including question text when stored in the world. History contains committed utterances in issue order, including an initial tool question if the fixture opened one. The two sources can overlap. A question stays at its original position across a drawing interruption. Read the English presentation with soplang-nlu rVSS, using the existing verified bank reading for a profile question. Citations remain evidence metadata. Never use future replies. At decision k the executor has added only earlier calls and observations in this request. Rejected transactions do not change the world or the transcript. A context overflow is a failure. No truncation of the experimental transcript.

The two history-only arms keep one opaque position per world wire. The policy gets no attributes, links or object classes as features. Typed argument validity still restricts the available destinations. Number and order of positions can leak structure. A pretrained sum model in particular can tie on two opaque destinations. Neither the literal object ID nor its name is a feature of an empty position. Tools continue to execute against the real world. This is the address-based VSS interface, not a test of systems which can generate free-form identifiers.

## Fit

[Replay depth](depth.json) counts the preceding speaker turns in the [archived ledger](https://github.com/ml-circuits-research/sop-llm-dataset/tree/a6efb455/datasets/common/simulation/batches/exchanges-v1). Run `python3 tools/simulation/exchanges/depth.py --check` from wireVM-webmeet to recount it. Of 9,822 training examples, 2,036 have no previous speaker, 2,367 have only the opening question and 5,419 have a prior user and assistant exchange. Only 295 have ten or more earlier requests. The maximum is 21. The 5,307 distinct current request syntax hashes include repeated contexts and do not count unique people or intents.

Use the original interleaved training conversations and rehearsal split. Preserve the 9,822 supervised turns (29,871 labelled decisions per pass), including 1,372 answers after a question, 380 interruptions and the same 4,035 controls twice. Replay setup turns without grading them. Carry the earlier requests through the first editor pass as well. Verify the historical interruption run against its locked ledger and match world, calls, questions and facts in every corresponding new run. Exact numerical addresses are recomputed for each context. Check common operation and argument labels, outputs, ordered history and initial parameter hashes across conditions. The live pilots are excluded. They do not add independent training visitors.

Use the original pretrained toolVSS sum and wireVSS copied initializations, same union of role keys across conditions, seed 731, 4,096 positions, AdamW at 0.00015, frozen vocabulary and lexical projection, five passes, same order, weights and partial-label loss. No gain100 or wide16 projection. No inference-only removal on a shared checkpoint. Register all jobs through pworker. For each input run `python -Bu tools/simulation/exchanges/run.py prepare inputN`, then after all five have been prepared run `python -Bu tools/simulation/exchanges/run.py train inputN MODE`.

## Compare

Use visible development cases. Count each panel separately. Compare 4 with 3 for the additional world, 4 with 5 and 3 with 2 for assistant replies, 5 with 1 for earlier requests. Also report 4 against 1. Keep the denominator when a later message is blocked. Show wins and losses on paired cases and uncertainty by resampling entire conversations. One seed gives no estimate of training variability.

* Profile uses the frozen 108 scheduled visitors, 540 answers and 497 confirmed directions in nlu-demo. Report correct, opposite, no score, final direction and completion with the existing over-20 decision accounting. Include separate counts for turns 2–5. The scheduled first question is supplied. A correct direction on a scheduled answer says nothing about an unsolicited opening.
* Drawing uses the 300 independent short board cases with the existing clutter grader. The 108 interruption pairs from interruptions.mjs check the preserved question and the subsequent answer on the policy's own world. Keep the 32 drawing commands distinct from their repeated assignments.
* Knowledge uses all 246 conversations in cases/conversations/knowledge.jsonl. Report exact responses with evidence where required by knowledge-recount.mjs, separately for single and multi-turn cases. Retain failed turns.
* Never combine the panels. Record the archive, jobs, readings, raw outputs and refusals. These results cannot establish a public-demo success rate.

### Clarification before fitting inputs 2 and 3

The owner asked what an opaque position means. A variable number of identical blanks could itself influence the decision and would give toolVSS identical keys for disconnected objects. Retain the checked packed arrays above for pointer validation, but exclude the entire address prefix from the sequence read by both policies in inputs 2 and 3. Shift the first actual input to sequence position zero. Use a fixed bipolar code for each anonymous output address at the argument head, independent of the values, types or number of world wires. This uses the existing key projection. No additional parameters. The executor still applies the same type constraints and publishes earlier operations within a request. Check equality of first-decision vectors for identical text on different boards and keep the outcome before judging task performance. Conditions 1, 4 and 5 are unaffected.
