# Training a single tool policy for WebMeet

Review draft · 21 December 2026

The immediate goal is to learn a complete sequence of tool calls from a user's message, SOP Lang syntax and the current world. A turn may contain several tasks. The selected policy owns every decision, including when to ask, decline or stop. The [integrity rule](AGENTS.md) applies to training, UI, inference and evaluation.

## What the current weights actually do

The earlier chat could solve drawing commands before invoking the selected policy. In a replay of nlu-demo revision `0d07ff2`, the policy was called on **0 of 86** drawing turns in the ten presentations and **0 of 72** gallery drawings. Those scores describe the old application. I retract their attribution to VSS.

The following measurements use rVSS, native browser spelling and the existing checkpoints `twice-wireVSS-061e149f3e23` and `twice-toolVSS-e62cf14521a4`. Runtime build `5a10a668d5c46618` removes the separate solution paths. We have not trained new weights for this comparison.

| Test | wireVSS | toolVSS | Interpretation |
|---|---:|---:|---|
| Ten old stories, drawing turns in order | 9/86 | 3/86 | Start each story empty. Keep the actual world after each turn. |
| Same requests, correct starting world supplied per turn | 27/86 | 16/86 | Diagnostic on the older instrumented revision with shortcuts suppressed. This removes much of the cost of earlier mistakes. |
| Single-message drawings, gallery | 0/72 | 0/72 | Names, directed edges, required labels, shapes, colours and layout. |
| Separate complex drawing requests | 0/20 | 0/20 | Two wireVSS runs changed a board. Neither matched the request. |
| Ten new scripted visitors, all turns | 1/98 | 0/98 | The one pass was a single node. Neither policy completed a conversation. |
| Mixed profile and drawing turns within those 98 | 0/30 | 0/30 | Both tasks must succeed in the same turn. |
| Complex Knowledge prompts | 0/118 | 0/118 | Required answer fragments and a source. Both models can answer some short lookups. |
| Signed profile axes | unsupported | unsupported | No axis observations on 132 requests. The active menu cannot express this output. |

[Inputs, replays and audit](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/model-only) · [Earlier drawing rubric and raw runs](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/credibility/drawing-results/5a10a668d5c46618/off)

The earlier 32-conversation drawing rubric passes 2/32 for wireVSS and 0/32 for toolVSS. It can credit unchanged boards and undo checks on already empty boards. A stricter rescore removes rejected replies and undo with no real change. Only the Library colour-and-undo conversation passes for wireVSS (1/32), with none for toolVSS (0/32). This is a post-hoc diagnostic. The old roughly 60-point composite combined a separate profile detector, an LLM judge, restraint and drawing. There is no current human comparison or comparable overall score. Do not pool these denominators.

## 1. Establish the ceiling before optimizing

- Pin the exact training stream, checkpoint hashes, reader, menu, observation vocabulary, runtime, split manifest and grader. Preserve the old edition in [sources.json](models/common/training/sources.json). Its 936,314 training rows include related turns and repeated patterns. Count unique sessions, families, multi-action turns, cross-module calls and operation frequencies after filtering. Report how many examples the optimizer actually consumes.
- For each failure record the first broken step. Distinguish a missing reading, missing value, missing operation, wrong first tool, wrong argument or reference, early stop, extra call, rejected transaction and incorrect committed world. Measure these rates by module, sequence length and starting board size.
- On a reviewed development sample, replay the human-labelled calls through the real VM with the actual reader output. Then repeat with verified syntax. A target that cannot execute even with correct calls is a contract or data problem. Keep such requests in the end-to-end denominator.
- Inspect the finite operation and argument menus, the maximum sequence length and availability of literals and object IDs. The present 67-entry policy cannot select signed profile evidence or all the newer editor controls. Adding a JS tool alone cannot teach a checkpoint to select it.

## 2. Define the next executable contract

- Keep one learned policy per strategy. The only linguistic analysis comes from soplang-nlu. Feed the policy the current reading, declared tools, world, open questions, recent turns and receipts from its own previous calls. Predict an operation plus typed argument references, execute privately, observe the result and repeat until STOP. Support explicit clarification and abstention.
- Give every node, edge, question, claim and evidence span a stable reference. Include training examples where object order, selection, names and nearby distractors disagree. The predicted target must survive reordering. A failed turn must leave the world intact.
- Add composable profiling operations for evidence, correction, retraction, follow-up and stop. Each observation needs subject, signed axis, quoted span and confidence. Record explicit facts separately. Keep unknown axes unknown. A guess inferred from a correlation cannot count as observed evidence.
- Require source IDs for Knowledge. Measure which requested facts actually exist in the local corpus. Label unavailable facts explicitly. For compound questions train multiple retrievals and an evidence-bound response.
- The executor validates, applies the selected operations, computes geometry and returns receipts. It cannot infer missing arguments from prose, rewrite predictions or silently select another tool. Keep labels and evaluation state outside inference.

## 3. Build and verify training data

1. Split by whole author, persona, scenario, graph structure and prompt family **before** generating variations. Group paraphrases, renamed nodes and reordered versions together. Deduplicate normalized text, graph isomorphisms and action traces across splits. Publish overlaps and retire every inspected example to development.
2. Review the [joint-v1 candidates](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/joint-v1). These include 7,048 diagram prompts, 1,700 knowledge prompts, 300 memory prompts and 121 turns from the ten old presentations. They are drafts. Some labels are shorthand or refer to unsupported tools. Never train directly on these files.
3. Store the initial world, prior dialogue, user text, actual SOP reading, acceptable call sequences with typed references, intermediate observations, final state and prohibited changes. For ambiguous turns specify the question to resolve and the allowed lack of change. Reject invalid labels and report every exclusion.
4. Write contrasting examples. Swap actor and recipient, switch arrow direction, negate a preference, mention a third party, refer to the previous answer or correct a mistaken claim. Use the same utterance on different boards and the same board with different goals. Include 5–10 turn conversations with real answers to the assistant's previous question.
5. Add single turns that both disclose something and request a drawing, followed by edits and a factual question. Include spelling mistakes, unseen names, partial instructions, irrelevant numbers and requests to stop. Have a second reviewer check a stratified sample against the resulting world and cited text.
6. Run materialization, training, inference and any LLM data generation or judging through pworker. Record job IDs, seeds, code revisions, artefact hashes, license and rejected rows. Never upload private chat logs as training examples.

## 4. Run controlled experiments

| Run | Change | Diagnostic |
|---|---|---|
| A | Freeze today's checkpoints and replay recorded development worlds | Establish reproducibility and first-error counts. |
| B | Rebuild both output heads for the new contract. Train identical verified single-step data. | Compare tool choice, typed slot accuracy and target binding. |
| C | Add complete traces, intermediate receipts and STOP targets. Balance short and long programs. | Compare correct-prefix length, extra calls, graph exact match and early stops. |
| D | Add mixed turns, user corrections and recovery from the model's own prior mistakes. | Compare prepared worlds with uninterrupted conversations. |
| E | Hold data and budget fixed. Compare rVSS and brainVSS, context length, reference representations and capacity one change at a time. | Identify a reader, representation or policy bottleneck before spending more compute. |

Use the same splits, compute budget and at least three seeds per comparison. Select checkpoints on development data. Keep MiniLM and apiLLM as separately identified comparisons only. Any improvement from a second model belongs to that system alone.

## 5. Decide whether to publish

- First gate is provenance. Every valid reading must reach the selected policy. Log rejected requests, STOP, tool arguments, receipts and actual state changes. Any bypass invalidates the run. Include syntax failures in user-facing success rates.
- Report exact full conversations, exact turns and final worlds separately. Require a real prior change for undo, preserve unrelated fields, and verify the direction of each edge. Count wrong-target edits, false profile evidence, unsupported facts and accidental destructive actions separately. Test the browser build on GitHub Pages.
- Proposed first development targets are 90% exact single edits on prepared boards, 50% exact independent multi-step drawings and 50% mixed turns. These are milestones for review. None establishes 90% credibility.
- Before a release, freeze a fresh unseen set and rubric. Compare the same tasks with independent human responses under blind review. Ask people to score grounding, naturalness, relevance of follow-up and willingness to continue. Report agreement, sample sizes and confidence intervals by conversation. Keep any LLM judge separate.
- Keep the original goal of over 90% as an unachieved target. Require a preregistered definition and independent results before claiming it. Publish failures, raw traces and coverage alongside any aggregate.

**Next deliverable:** a versioned contract, an executable set of reviewed mixed traces, and a table of first failures on those traces. Train both strategies only after the labels can execute and the split checks pass.
