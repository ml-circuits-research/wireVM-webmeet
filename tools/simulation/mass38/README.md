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
