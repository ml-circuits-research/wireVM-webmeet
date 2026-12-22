# Matched drawing lookup labels

These scripts generate and check training supervision for the existing drawing menu. They make no policy predictions. The executor receives typed arguments only. The public demo receives no new rules. Every policy must still predict every step, every pointer and when to stop.

## Existing messages

Recreate `runs/balanced34/scene.jsonl` with [the original grouping script](../balanced34/rows.py). Run `node tools/simulation/find39/paired.mjs` through pworker. The 3,309 source rows remain in their existing order. Their assignments, messages, SOP readings, boards, original edit and committed response are unchanged. The grouped add/edit siblings stay together. The two derived streams have [checksums and counts](../../../tests/lineage/simulation/find39/paired.json) and a [per-request ledger](../../../tests/lineage/simulation/find39/paired.jsonl).

- `runs/find39/scene.jsonl` adds a lookup on 354 of the 358 colour-referenced training turns. Four have no exact current literal. They retain the source action.
- `runs/find39/names.jsonl` adds those lookups plus 357 of 360 by name. Three more lack the exact label. The queries come from the annotated object's stored colour or name. The object is the source for these arrow requests. Each lookup must return exactly that object before the original edit runs. A missing literal leaves the original verified training plan in both streams. No such fallback exists at inference.
- All 358 position turns remain unchanged. The current lookup compares labels and colours. It has no argument for rank, coordinates or layout. All 4,740 current literal queries were tried on fresh transactions. In 34 colour-edit turns a literal alone returns the desired node. Such messages can mention both position and the old colour. This is insufficient evidence of rank retrieval.

The lookup result is a `draw.outcome` observation with a reference to the matched node. We check that the pointer contract rejects that outcome itself in a node slot. The second action still points to the original `draw.node` handle. Learning that link is part of the task. No slot is bound automatically.

Pworker job `gpu-410cf5644635` used the unweighted typed runtime and input4. The scripts read only training sources. These counts refer to label reachability and cannot establish model accuracy.

## Additional worlds

Run `node tools/simulation/find39/fresh.mjs` via pworker. [Plan IDs](../../../tests/lineage/simulation/find39/fresh-plans.jsonl) precede the [typed witnesses](../../../tests/lineage/simulation/find39/fresh-witnesses.jsonl.gz). The [manifest](../../../tests/lineage/simulation/find39/fresh.json) hashes uncompressed bytes. Five sizes, five edits, four rank bands and three reference briefs give 300 families with eight fresh worlds each. IDs and left-to-right order are independently shuffled. Each world has a unique current colour per node. Names are sampled from a generated pool with occasional shape or colour words. This is a single horizontal row. Most requests have no need to disambiguate repeated colours. The two ends of arrows alternate as the focal role.

Pworker job `gpu-d5170a275c96` verified 2,400 direct programs plus 1,600 unambiguous name or colour lookups that lead to the same effect before any author received a writing brief. Each brief contains the starting row, intended visual change, focal object and voice. The writer does not see any calls. Five edit families are represented. The wider contract census remains [a different report](../../../tests/lineage/simulation/drawPlans38/summary.json).

## Replay

After collecting the `findauthor39` subscription receipts, run these commands under pworker. The reader can be partitioned by passing a zero-based lane and a total lane count. Add `--check` to reproduce existing packet files.

```sh
node tools/simulation/find39/read.mjs 0 1 --check
node tools/simulation/find39/merge.mjs
```

The `fresh.jsonl` control has legal one-step actions. The `fresh-colour.jsonl` variant prefixes those colour references for which a lookup has a reachable pointer and the same result. The `fresh-both.jsonl` variant also includes eligible name references. All three streams keep the same accepted IDs and order. The prefix ledger is sufficient to reconstruct both experimental streams without storing duplicate scenes. No second reader judges phrasing. A legal program can still misrepresent a message. A reference assignment describes the requested style, with no guarantee that the writer followed it.
