# Two explicit lookups before an arrow

The [visible arrow diagnosis](../../../tests/lineage/simulation/find39/pairs.md) shows that an edit can correctly follow a colour lookup and still point to the wrong named endpoint. This additional training variant tests whether the existing menu can express both lookups explicitly. No model was fitted on this variant.

Run `node tools/simulation/find39/arrows.mjs` under pworker after producing the original [colour lookup streams](README.md). The script reads only the two hash-checked training files under `runs/find39`. It checks every split and rejects any reserved parent. The development texts are never opened. Every request stays in its original family and order.

The generator uses the annotated reference type, the original target IDs and the original scene. It checks that the exact current literal is available and executes the real search separately for each endpoint. A position cannot be queried by this menu. If both searches return the correct unique node, the new label keeps any earlier edit, searches first for the source and then for the destination, and ends with the original directed arrow and stop. Both lookups must still resolve on this combined transaction. The final board and assistant reply must equal the existing verified result. No phrase is parsed by the generator. No step is added during inference.

| Original training stream | Arrows | Source reachable | Destination reachable | Both reachable | Full repeated lookup and edit verified |
|---|---:|---:|---:|---:|---:|
| scene.jsonl | 504 | 432 | 504 | 432 | 432 |
| fresh-colour.jsonl | 440 | 360 | 359 | 280 | 280 |
| All | 944 | 792 | 863 | 712 | 712 |

The 712 successful rewrites include 520 references by name and 192 by colour. All 232 position references retain their original training calls. Of these, 152 would require a rank query for the source and 80 for the destination. One also lacked an exact literal for the named destination.

Pworker job `gpu-7683a286db98` ran the input4 typed replay without policy weights. The [summary](../../../tests/lineage/simulation/find39/arrow-replay.json) records both input and output hashes. The [ledger](../../../tests/lineage/simulation/find39/arrow-replay.jsonl.gz) records all probe results and the exact replacement calls, targets and reply readings for accepted changes. Each original row can be reconstructed from the original stream plus its ledger entry. The optional outputs `arrow-balanced.jsonl` and `arrow-fresh.jsonl` replace their respective source files for a separate comparison. Never append either to its own source in the same fit.

These figures describe reachable labels on exposed training messages. Existing typed assignments, easy exact names and unique colours can favour the result. Two legal queries do not establish that a model will predict them or keep the two results distinct.
