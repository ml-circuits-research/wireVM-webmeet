# Profile 32 opening diagnosis

Preregistered after profile31 development. All 18 social openings have been seen. This is a targeted development intervention using the same inputs and grader. No sealed data, new writer calls, public model changes or extra labels. All neural runs use pworker.

## Question and diagnosis

When the executor reports a missing question argument, which operation did the policy actually select? Trace the first decision on all 24 opening messages for both unadapted interleaved-v1 references and the policies below. Record winning operation, legal pointer counts and score of the ask action. Check that replaying existing inputs with the trace yields the same actual calls, observations and outcome. Trace arrays are read only and no operation is forbidden or replaced.

## Paired comparison

Start each of toolVSS and wireVSS from its three profile31 directions checkpoints, one per order seed 731, 732 and 733. This arm learned directions and had no new opening labels. Keep the whole recurrent network, value features and pointer layer frozen. Update only the ordinary operation weight and bias on all operations including STOP. A wrong operation can demand a slot with no legal argument even when the pointer ranks perfectly. Adapting only the operation table tests this explanation without retraining how it selects arguments.

Use the exact profile31 replay and identical full turn shuffles, minibatches and optimizers across arms for each order. Cache frozen states of the labelled prefixes. All 241 rehearsal turns, 205 directions and 14 named drawing openings remain active. Keep the 84 absence examples weight zero throughout to isolate starting an interview.

1. **Control** gives all 42 social openings zero loss weight.
2. **Ordinary** adds 42 opening turns at unit weight, including their STOP labels.
3. **Balanced** adds the same 42 turns with total loss weight across their decisions equal to that of the other active decisions.

Train 40 passes of the small linear operation layer, AdamW learning rate 0.002, 16 turns per update, gradient norm clip 1. Normalize each arm's total active decision weight to the number of scheduled decisions. Retain final weights only, without checkpoint selection. Record first-decision fit on the 42 social examples and the named drawings, before and after. A high fit with poor development transfer would implicate sample diversity or the frozen representation. Do not use masks, thresholds, lexical matching or remediation during inference.

## Reports

* Use the unchanged profile31 count function on all 168 messages for each of the 6 direction references and 18 new candidates. Keep questions, refusals, unsolicited scores, exact drawings, directions, coverage, unsupported scores and triples separate. Pair by visitor and order to compare ordinary with control and balanced with ordinary. Keep the original profile31 results intact.
* For each of those 24 runs include all 215 single-turn Knowledge cases from conversations/knowledge.jsonl and all 300 short boards from clutter/requests.jsonl. Reuse the existing soplang-nlu readings. Check exact sourced answers on the existing Knowledge targets and the original short drawing effects. Preserve failures, profile changes and unintended questions separately. A policy that simply starts an interview on every command fails these controls.
* Report no aggregate score. Inspecting the original results makes this visible development. Six SOL voices cannot support claims about people or a production candidate.
