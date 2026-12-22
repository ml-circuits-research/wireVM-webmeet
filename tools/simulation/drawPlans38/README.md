# Drawing plans, authoring and replay

The training generator reads the [frozen menu](../../../tests/lineage/simulation/order32/scene/input1.json) and [argument classes](../../../tests/lineage/simulation/coverage/classes.json). No visitor text is available when it chooses a typed plan. All execution and rVSS work runs through pworker. No weights make predictions in these jobs.

The [typed census](../../../tests/lineage/simulation/drawPlans38/summary.json) contains 45 operations and 66 declared slot patterns. Seven patterns use the abstract supertype `draw.object`. Every real handle is a node, edge or group. Movement accepts the other two concrete kinds in its declaration but requires a node during execution. Of 57 signatures with witnesses, some need a previous turn or another call. A selection is temporary. Building one alone does not commit an answer. The generator checks both supplying a control selection and producing it through earlier calls. It records a complete composition ending in layout when the focal operation emits a selection.

The [plans](../../../tests/lineage/simulation/drawPlans38/plans.jsonl) subdivide the typed patterns by identity, finite value domains, relation to an existing arrow, membership and state. They include incompatible attempts. Numeric and free-string arguments are sampled. This is a census of declared types with representative values. It cannot prove every value or world executable. Grouped and connected delete fixtures can satisfy both conditions. The [rows](../../../tests/lineage/simulation/drawPlans38/rows.jsonl) retain all reasons for failure, including two overlapping placements followed by fresh boards. The [compressed evidence](../../../tests/lineage/simulation/drawPlans38/witnesses.jsonl.gz) contains every concrete program, starting state, setup, control inputs and effects. Hashes of compressed logs refer to the uncompressed bytes.

For each of 325 executable plans the writer received eight independent assignments. The reference instructions vary name, colour, position, prior inspection, selection, distractor labels and voice. Availability depends on the goal. A requested style does not prove the writer followed it. World labels come from a generated pool and include repeated colour and shape words. Positions are independent of storage order. The training split is grouped by parent across replacements.

## Reproduction

Use the original release assets and the same source version for the archived counts. The archived loader file digest was `34e37e48c7ed277aa6faade45994236b1c78028d9a50d964afbef43b8e547fdc`. The first 2,600 requests use the same fresh world ledger and the actual author receipts. Run the following commands from the repository root under pworker. They check existing outputs for exact equality. No new author sessions are needed.

```sh
node tools/simulation/drawPlans38/run.mjs
node tools/simulation/drawPlans38/briefs.mjs
node tools/simulation/drawPlans38/replay.mjs 0 1 --check
node tools/simulation/drawPlans38/merge.mjs
node tools/simulation/drawPlans38/fill.mjs
DRAW_STUDY=fill node tools/simulation/drawPlans38/replay.mjs 0 1 --check
DRAW_STUDY=fill node tools/simulation/drawPlans38/merge.mjs
```

The active SOP reader supplies the current request. Every earlier message and committed response is read in chronological order. The executor receives the exact planned pointers, with no replacement when a literal is missing. A complete record requires identical board, focus, pending question and assistant reply, including a successful reading of that reply. Success verifies that an assigned program can run against the reading. This batch omits independent interpretation, so an ambiguous, incomplete or contradictory wording can still be admitted. Archive all failures and raw receipts for error analysis.

## Jobs and limits

- `gpu-807bdceb2974` ran the original census. `gpu-02cb08b7d88e` replayed 100 author packets. `gpu-ae5c555ca3e3` assembled the main ledger. `gpu-ae53eaa2278a` reproduced the census and merged hashes after extracting the builder.
- `gpu-2c8dc2b75eee` checked all 239 misses against the full frame contract and generated 239 new worlds. The [allocation](../../../tests/lineage/simulation/drawFill39/allocation.jsonl) separates 119 compatible replacements from 120 incompatible connector settings. `gpu-ea090a9d45bb` replayed the 119 compatible requests. `gpu-8334648e6caa` checked the merged replacement ledger.
- The corresponding subscription receipt folders are `drawauthor38`, `drawfillauthor39` and `drawschemaauthor39` in sop-llm-dataset. The tool archives always separate independent commands, procedural turns, compositions and failures. The local fit stream concatenates successful groups in that order. An intermediate selection cannot finish on its own, so train compositions only with an encoder that retains an open prefix.
- These counts describe proposed training labels. They are neither a VSS accuracy measurement nor evidence of generalization. Inspection of author drafts is development work. No sealed wording or held-out examples were read by the generator.

## Connector compatibility

The released archive `models/common/assets/runtime.zip` has SHA-256 `073c67869678346144c9e1ffd9c20e2dd921b75c5f49db03ff95c4bf6a8d3f90`. The older loader merged optional drawing fields into the host session profiles. The frame layer independently validated published edits using the archive's unextended library profile. Nondefault connector settings passed the base editor but that second check rejected the resulting drawing view. Upgrading the optional fields on the same library profile fixes the mismatch. The full operation, slot, domain, class, catalog and dataset digest remained `775da0d73010b14872aa4db737b353a6a8b044244d00421ad396a915dbdeadbe`.


The [probe](../../../tests/lineage/simulation/drawFill39/schema-probe.json) records loader SHA-256 `34e37e48c7ed277aa6faade45994236b1c78028d9a50d964afbef43b8e547fdc` before and `a250d4d2140e09d88e848a86273cfaf8dc210b970f1c03a644975fbe3463d6f5` after. Pworker job `gpu-40f38441b86b` compared an isolated change against the installed historical source. All 120 typed changes failed before and all 120 succeeded after. Among 120 separate Opus drafts the same 117 with a complete reading and reachable pointers failed before and succeeded after. The other three still have missing readings or pointers. Pworker job `gpu-43a3b7c76499` verified the installed fix against every stored result, then replayed those 120 drafts and materialized the 117 complete exchanges.

Run the regression under pworker. The default invocation checks the installed loader. The optional comparison uses isolated copies of the loader alongside the same dependency files. Neither command changes the installed menu. The separate replay generates `runs/drawSchema39/scene.jsonl`.

```sh
node tools/simulation/drawPlans38/schema.mjs
node tools/simulation/drawPlans38/schema.mjs --comparison
DRAW_STUDY=schema node tools/simulation/drawPlans38/replay.mjs 0 1 --check
DRAW_STUDY=schema node tools/simulation/drawPlans38/merge.mjs
```

The archived original and replacement replays above require the historical source at `8fa27a4` for exact pre-fix counts. Under the newer loader, views with nondefault start caps, end caps and routing can pass the full frame check. That includes previously rejected calls on any panel exercising these fields. Explicit defaults still omit the field. This probe measures compatibility and does not predict policy quality.
