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

## Frozen development families

[split.json](../../../tests/lineage/simulation/find39/split.json) is the assignment of record for the fresh cohort. The proposal generator marks all raw worlds as training candidates. The final split was recorded at `cba67d9` before any fresh language packet arrived. It reserves 25 complete colour-reference families, one rank band per size and operation via a fixed rotation. All 200 variants, including failed or inaccessible requests, stay out of every fit. The three fresh fit streams contain only the other 275 families. Use the final ledgers for training. Do not consume the raw author plans or the complete replay logs as training data. The development families are visible diagnostic material and have no sealed status.

## What happens after a successful lookup

Run the diagnostic with a fitting archive in `runs/mass38`. The example below shows the toolVSS joint policy and training partition. Repeat for `wireVSS`, the `query` training stage and the `development` partition. Each script runs under pworker. Run each swap generation once per partition. The autonomous arm of the first command never receives the reference prefix.

```sh
node tools/simulation/find39/second.mjs toolVSS joint training
node tools/simulation/find39/swaps.mjs training
node tools/simulation/find39/follow.mjs toolVSS joint training
```

In the conditional arm only, the diagnostic provides the verified lookup to the executor. Its real `draw.outcome` must contain exactly the right node. A new model decoder then gets the actual combined sequence of board, current reading, supplied call and result. The decoder alone chooses the next call. We separately count the next operation, the named argument slot pointing to the matched object, their intersection, exact second call, and exact resulting board followed by an immediate stop. The slot is the target of the edit or the specified source or destination of an arrow. If the autonomous policy produced exactly that lookup first, its following choice must equal the conditional choice.

The intervention checks whether the second choice tracks a changed referent. It exchanges only two colours on an otherwise identical initial scene. A deterministic permutation based on the example ID selects the first legal peer, excluding the other endpoint of the arrow. The real editor must validate the scene, retrieve the other object and commit the corresponding edit with all remaining arguments unchanged. The caller then measures whether the predicted slot is correct on both boards. Every attempted peer, rejected alternative and accepted state is stored. This is an offline control. It does not assert that every original natural message still applies to the exchanged board. The initial colours and the returned reference change together, so this control cannot isolate the causal contribution of the lookup alone.

Raw per-turn results are in [the lineage directory](../../../tests/lineage/simulation/find39). The `second-*` logs include the exact prefix, the subsequent candidate decision and separate autonomous outcome. The `swaps-*` logs include the changed world and authorized alternate edit. The `follow-*` logs pair original and changed decisions. All gzip digests use the uncompressed bytes.

### Local fit path

After `merge.mjs` finishes, the bulk fit may read `runs/fresh39/scene.jsonl` as a symbolic link to `../find39/fresh.jsonl`. The merged hash of the direct training control is `0391fb1e0ed01a2619a39cdc293c3005ef3f3eb7afc008b3539d8438d0a6811c`. All three variants retain 2,195 requests and 275 parents, with identical IDs and order. Use only one of these variants in each fit. Pworker job `gpu-052e6a63ada2` performed the two-lane SOP and editor replay. Full training and development split details are in the dataset's `subscription/find39` folder.
