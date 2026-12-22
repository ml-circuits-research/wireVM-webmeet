# Joint bulk continuation

Use pworker for replay, packing, fitting and inference. Keep the browser release unchanged. The parent models are exchanges-v1 input4, with real world state and both speakers in previous exchanges. The terms and lexical projection stay frozen. Both networks train their shared action logits, argument pointers and STOP. The seed is 731. See tests/lineage/simulation/mass38 for the per-pack traces and counts.

## Data and order

1. Recreate exchanges-v1/input4, stories35/scene/input4 and balanced34 training scenes from their existing recipes. Materialize drawPlans38, drawFill39, factsPlans38 and find39 from the archived conversation batches. Run pack.py for each scene directory, including balanced34. Do not concatenate the alternative labels for balanced34 and find39. Only the 354 reachable property references differ.
2. For knowledge, flows, observe and supplement see conversationPlans38. For inference use author38/collect.mjs infer, then shards.py infer runs/infer38/messages.jsonl DATA/infer 6, then conversationPlans38/pack.py DATA/infer runs/conversationPlans38/infer. DATA is ../sop-llm-dataset/datasets/common/simulation/batches/conversationPlans38. The first observeFast pack used five simultaneous workers. The single-stream observe archive reproduces its uncompressed trace and the identical array file. See conversationPlans38/parity.json.
3. Fit train.py MODE initial and train.py MODE joint mass38/drawFill39 separately in each architecture. For lookup use querybase then query with the same supplement, both stages starting with lookup labels. The earlier find run used mixed supervision across stages. It remains an exploratory record only. No study combines the two plan forms in one training set.
4. After both architectures finish, report.py STAGE reconstructs per-row counts from exactly the supervised numerical addresses. Candidate archives and run JSONs go to models/<mode>/weights/candidates/mass38. Coverage reports go to tests/lineage/simulation/mass38. Use the nlu-demo benchmarks/webmeet/scripts/context/mass38/run.sh script from the workspace root for each mode and stage. Generate the comparison with mass38/report.py in that benchmark directory.
5. For the large pairs39 archive, split.py accepts source folder, number of parts and worker count. It assigns whole families to workers deterministically in archive order. The early pilot is a subset. Never count it twice.

## Reading the measurements

Exposure counts are per pass. A masked operation does not teach that choice. There is no additional weight for producing many steps. Extra calls must survive the same executor as in the demo. A correct action with a wrong target or incorrect resulting board fails. Teacher forcing a lookup is a separate conditional diagnostic and cannot establish end-to-end success. The displayed development panels are inspectable and seen. The owner and reviewer control sealed evaluation and promotion.

## Replaying the large continuation

Use the same module-specific recipes for [profile conversations](../conversationPlans38/README.md), [paired edits](../pairs39/README.md), [renames](../rename39/README.md) and [lookup plans](../find39/README.md). For the pilot, start at joint. For pairs, start at query. The first 1,004 paired edits form a subset of the full archive and are used only by the pilot. The eight parts of pairs39 are a partition of 16,154 accepted training requests. The separate 40 revision cases are additional. Each full pass includes 659 original accepted rename requests. The 92 later Codex replacements are outside this run. The 25 colour-development parents stay excluded.

Run the following commands as pworker jobs from wireVM-webmeet after materializing the source scenes. Set MODE to one architecture per fit. A completed weight archive cannot be overwritten.

```sh
s=tools/simulation/mass38
python3 "$s/pack.py" pairs39-revision
python3 "$s/split.py" pairs39 8 3
python3 "$s/train.py" "$MODE" pilot mass38/drawFill39 mass38/drawSchema39 mass38/pairs39-first conversationPlans38/neutral conversationPlans38/refusal
python3 "$s/train.py" "$MODE" pairs \
  mass38/drawFill39 mass38/drawSchema39 mass38/freshSearch39 mass38/pairs39-revision \
  mass38/pairs39-00 mass38/pairs39-01 mass38/pairs39-02 mass38/pairs39-03 \
  mass38/pairs39-04 mass38/pairs39-05 mass38/pairs39-06 mass38/pairs39-07 \
  conversationPlans38/multi conversationPlans38/multiFill conversationPlans38/multiShort \
  conversationPlans38/returns conversationPlans38/neutral conversationPlans38/refusal mass38/rename39
```

Each full epoch has 47,881 requests and 153,037 decisions including STOP. These are scheduled rows, not unique conversations. The checkpoint metadata records the number of masked operations, per-pack counts, schedule hashes, parent digest, loss and elapsed time. The [public comparison](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/mass38) distinguishes autonomous state from prepared prefixes. The [conditional study](../../../tests/lineage/simulation/find39) separately supplies a real lookup result to test the next decision.

## Are unseen sequences the only obstacle?

Run `python3 -B tools/simulation/mass38/sequences.py` after both benchmark runs and the training recount. It joins every visible request to its actual pass flag and to the number of complete training programs with the same ordered tools, argument types and object reuse. An object repeated at the third action keeps the same identity as in the first. The count excludes any whole program with a masked operation. Adjacent pairs are counted separately, including inside longer programs. These structural counts ignore wording, literal values, previous exchanges and distractors. They count the reference program even when another valid program could achieve the same result.

| Matching training structure | Query | Pairs |
|---|---:|---:|
| Complete short edit /300 | 293 | 300 |
| Both calls of a two-edit request /50 | 43 | 50 |
| Consecutive pairs in stories /215 | 161 | 215 |
| Whole story turns /84 | 18 | 39 |
| Whole story turns with at least three operations /54 | 9 | 9 |
| Opening turns /14 | 3 | 3 |

The new data filled the gaps for two operations. They added no new complete reference structures for longer turns in this panel. For the 50 two-edit requests, the large run has between 8 and 300 matching training programs per reference structure. It solves 4 with wireVSS and 0 with toolVSS. This argues against an explanation based on missing operation pairs alone. It cannot distinguish poor grounding from inadequate variety within a structure. The [query](../../../tests/lineage/simulation/mass38/query-sequences.json) and [pairs](../../../tests/lineage/simulation/mass38/pairs-sequences.json) counts include every case ID and the hashes of the graded observations.

## Matched drawing supervision in reviews 39 and 40

The baseline runs querybase, query and pairs. The arrow arm runs arrowbase, arrowquery and arrows. The name arm runs namebase, namequery and names. Each arm starts at the original exchanges-v1 input4 checkpoint. The control metadata in runs/mass38 sets the pack order, seeds, pass count and optimizer settings. The [arrow](../find39/arrows.md) and [name](../find39/names.md) ledgers verify the original and substitute streams. The alternate targets change the number of decisions. Sorting by encoded length before batching also changes the order of some examples. Compare the schedule digests in the metadata. These experiments do not isolate a single causal mechanism.

Under pworker, create runs/arrow39-balanced/scene.jsonl and runs/arrow39-fresh/scene.jsonl as links to the corresponding runs/find39/arrow-balanced.jsonl and runs/find39/arrow-fresh.jsonl. Use pack.py on each directory name. Repeat with name39-balanced, name39-fresh and the corresponding name files. Use train.py MODE STAGE with no extra arguments for each matched stage. Use the [registered job](pworker/names.md) for the name chain. Run report.py STAGE when both modes are complete.

The official development outcome remains the autonomous final board. [Endpoint diagnostics](../../../tests/lineage/simulation/find39/endpoints.json) describe which of the 40 colour-referenced arrows began with both correct lookups. Giving the model just one lookup and expecting the edit at the very next step would penalize the desired second lookup. Conditional single-lookup grades are preserved for traceability. [The 300 named requests](https://github.com/ml-circuits-research/nlu-demo/blob/main/benchmarks/webmeet/results/context/mass38/short.md) have grey nodes and cannot measure identification by colour or position.
