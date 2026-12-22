# Profile 31 offline workflow

The [ledger](../../../tests/lineage/simulation/profile31/) links the protocol, training decisions, failed jobs and verification instructions. Work in sibling checkouts. Use pworker for every neural read, writer, fit or policy invocation. Recorded jobs can be checked offline without service calls. Outputs are exclusive creates. Preserve them and run reproductions in a separate workspace.

## Data pipeline

1. `design.mjs` assigns whole visitors first. Each opening is an actual tool execution with that question first in the available bank. The first messages have an empty world. For all replies, the previous question is the only profile context.
2. `write.mjs SPLIT FAMILY [fragment ...]` registers writer requests with pworker. `jobs.mjs` records payloads, raw completions and all retries. No instruction contains a target tool call. `replies.mjs SPLIT` checks structure and selects one accepted completion per fragment. An author may see several questions at once but the alternatives never form a dialogue.
3. `syntax.mjs SPLIT` preserves the rVSS reading or its failure. `annotate.mjs SPLIT FAMILY [batch ...]` registers independent shuffled anonymous readings through pworker. `labels.mjs SPLIT` reconciles them with preassigned intentions. Consult the committed requests for parameters. The original run retried structurally invalid outputs and retained them. No retry was based on whether the reader agreed with the writer.
4. `encode.mjs` restores the recorded training states and verifies the executor effect before encoding traces. It also replays 128 whole training sessions from the verified lexical sample. See [rehearsal generation](../lexical.md). `feature.mjs` derives a group only from an unanswered question already present in the input world. No call made later in the turn can provide that group. The ordinary current-value embedding stays present in every adaptation.
5. `train.py MODE` starts a local fit in a pworker job using the NLP Python environment. It caches the frozen recurrent state of labelled prefixes and checks the ordinary logits and legal pointer scores. Each variant updates only the operation layer and the current-value embedding. It uses the pointer loss on the same state. The loss sums probability over both intensities on the labelled side. Keep the frozen Python dependencies in the same environment as other simulation experiments.
6. For model evaluation, use the archived data and rebuilt ZIPs. The command below is for the body of a pworker job on a clean output directory in a reproduction workspace. Use each mode in a separate job. Raw logs have no expected labels. Run the offline report after both jobs.

```sh
node nlu-demo/benchmarks/webmeet/scripts/context/profile31/run.mjs toolVSS
node nlu-demo/benchmarks/webmeet/scripts/context/profile31/run.mjs wireVSS
```

The development runner only reads the message, its syntax and the prior world. The teaching labels live outside model inference. Exact drawings are checked against the independently named node after the model returns. A question selected by a candidate is never supplied by the scorer.
