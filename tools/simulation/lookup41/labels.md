# Auditing training board labels

Run in wireVM-webmeet through the CPU worker. Each invocation writes a JSON report to stdout. Choose a fresh filename after admission.

```sh
node tools/simulation/lookup41/labels.mjs
node tools/simulation/lookup41/labels.mjs --neighbours
node tools/simulation/lookup41/labels.mjs --neighbours --accepted first.jsonl.gz second.jsonl.gz
```

The default input covers plans, compound and relative. The optional flag adds the new sibling boards and checks every exchange of names, object IDs and locations. All archives must be training allocations. Replay records can be plain or gzip JSONL. Use records with `origin` identifying the original plan row and `accepted` indicating success, a JSON array of original IDs, or one ID per line. Duplicate IDs count once. If at least one paraphrase succeeds the board appears in the admitted selection. Supply every archive relevant to the comparison. The program rejects unknown IDs and empty selections. It never reads a visitor message to decide which board to count.

## Reading the counts

- A goal with one assigned match for every required role supplies the target IDs. An arrow contributes both endpoints. Each target is counted once per board in totals. Background nodes outside all assigned results count as distractors only when the board has a resolved goal.
- Candidates cover assigned IDs without a fully resolved goal. Other nodes are kept separate. The per-action tables repeat a board's distractors for each resolved goal. They cannot be summed across actions to recover the board totals.
- Names preserve case. Folded comparisons use Unicode NFKC and lowercase. Styles describe word count, digits and capitals after the first character of any word. Collision counts use whole names and the training vocabulary. No optional extension entries are used to generate training labels.
- ID rank uses the numeric object ID. Coordinates use ascending X or Y. Ties share their average rank. The mean fraction runs from zero at the first rank to one at the last. Constant axes are counted separately and excluded from the mean.
- A close pair shares a whole word or differs by one insertion, deletion or substitution after folding. This count excludes pairs that share only a prefix or suffix. `pairedOrigins` separately checks the five neighbour designs and reports whether neither, one or both sibling boards remain in the selection. Design, action and slot subtotals count complete pairs only.
- A balanced mean can conceal dependencies within a particular action or label style. Siblings repeat boards and words intentionally. These are measurements of the assigned training data. They do not predict how often a model will find the correct object.

## Records

`tests/lineage/simulation/lookup41/labels.json` is the original planned allocation, written under `gpu-f03fb51cc4d9`. Job `gpu-3d404ba2dff6` repeated that audit byte for byte and produced `labels-neighbours.json` for the expanded allocation. Each JSON includes uncompressed archive hashes. For an admitted subset the report also includes file hashes and a hash of the sorted list of admitted origin IDs.
