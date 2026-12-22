# Stored facts and clarification plans

These are teacher labels for the stored facts tools. No profile-axis scoring, general chat, model prediction or policy training occurred here. [Job receipts](jobs.json) identify the executor, reader and subscription author runs. The sibling `sop-llm-dataset` repository holds the full [batch](https://github.com/ml-circuits-research/sop-llm-dataset/tree/main/datasets/common/simulation/batches/factsPlans38).

| Split | Complete conversations | Turns | With previous replies | Distinct normalized messages | Different turn programs |
|---|---:|---:|---:|---:|---:|
| Training | 64 | 328 | 264 | 319 | 43 |
| Visible development | 8 | 40 | 32 | 39 | 5 |

All eight training families have eight authored variations. The 41 training steps have 4–8 distinct SOP structures apiece. Only 23 steps reach eight. Repeated syntax and repeated short questions remain in the archive. [Per-step variation](variation.jsonl) removes literal strings from the syntax wires while preserving types, slots, reference topology and non-string values. [Per-program counts](programs.jsonl) group the actual ordered labels after abstracting copied literals. The nested ownership family was reserved in advance. Two turn patterns overlap, but no complete trajectory or normalized message does. No independent evaluation wording was read.

## Procedure

1. [Symbolic plans](../../../../tools/simulation/factsPlans38/plans.mjs) select registered operation and slot names before any writing. They vary identity, relationship, object, field, position in the exchange and literal values. Each conversation starts from empty memory. The current turn can address a result published by an earlier operation.
2. The [proof](proof-a.json) ran through the real executor with isolated literals supplied by the published rVSS reader. All 72 trajectories completed. Plan and proof were frozen in `wireVM-webmeet` commit `2fdf754` and `sop-llm-dataset` commit `7b423604` before writing began.
3. Writers saw the intended situation, required literal values, voice assignment and actual assistant replies. The packets contained no tools or wire addresses. Each Claude Code subscription job ran through pworker with no API credentials, tools or shared writer sessions. There was no second language model checking intent.
4. Replay started again from empty memory, this time using the authored visitor utterance and the actual previously committed replies. It required all typed pointers and STOP, matching entire before and after session hashes, the same calls, stored facts, assistant text and assistant reading. The next input4 context contains both speakers in order. The selected example is the first complete attempt for that entire conversation.
5. [Round A](replay-a.json) completed 62 of 72 conversations. A malformed writer packet, unavailable literal pointers and a reader failure blocked the rest. [Round B](replay-b.json) completed nine of ten. [Round C](replay-c.json) completed two, including one previously accepted filler conversation to meet the author packet size. Every attempt is retained. No input was repaired by hand.

This establishes execution and reachability. It cannot establish that each English utterance implies exactly its label, or that a learned policy can recover the label. The writer saw the intended reply. The eight forms vary language and facts within a small defined set of trajectories. The settings, number of matches and underlying themes are correlated by construction.

## Contract gaps

[Argument inventory](argument-sources.jsonl) covers 16 executable tool codes across the training rows. Three other codes from the relevant menu slice still lack complete executable training labels.

- The registry rejects `tool.dialog-reply`. No generic reply was enabled.
- `tool.frame-inverse` and `tool.frame-related` return a `frames.set`. No registered slot consumes that type. On a populated world the [typed probes](query-probes.jsonl) obtained one item for a name lookup, one for the outgoing relation and one for the incoming relation. The executor rejected all three commits with “Use the query result before committing”. A query ending in that result cannot be used as a standalone task. No unrelated final action was appended.

## Offline verification

From `wireVM-webmeet` with the dataset repository alongside it, use Node to verify the recorded plans, prompt hashes, replay receipts, compressed training views and local input4 scene file. These commands do not invoke a reader or author.

```sh
p=tools/simulation/factsPlans38
node "$p/plans.mjs" --check
node "$p/packets.mjs" a --check
for round in b c; do
  node "$p/supplement.mjs" "$round" --check
  node "$p/packets.mjs" "$round" --check
done
node "$p/assemble.mjs" --check
node "$p/scene.mjs"
```

`scene.mjs` emits or verifies only the 328 training rows at `runs/factsPlans38/scene.jsonl`. The parent conversation ID binds every prefix to the same split. A replay that invokes a reader or author must use pworker. The weights are disabled. Writer receipts are frozen and must never be overwritten.
