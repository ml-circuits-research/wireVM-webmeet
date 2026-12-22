# Label transfer on paired drawing requests

[The frozen panel](transfer.jsonl) contains 48 independent semantic roots and 144 rows. Use exactly the same rows before and after training. This is visible development material. Its SHA-256 is `e4f28023454bf5f6435527a10807325562549fa71e97ec7e54d66d4026b5c170`.

I wrote the requests, goals and label sets independently as a Codex agent. The [deterministic builder](../../../../tools/simulation/lookup41/transfer.mjs) uses only the declarations in its own file and Node standard libraries. It does not import training requests, vocabulary files, model outputs or other cases. The invented names were coined for this panel. No training vocabulary search was performed, so their absence from every historical source is unverified.

The six label categories have eight roots each. They cover ordinary place names, two-word labels, a shared initial word, similar alphanumeric codes, coined names and near-identical spellings. Each root has five nodes. There are 24 single-goal requests, 14 double requests and 10 triples. The 82 goals comprise 49 colour changes, 21 arrows, six inspection questions and six remarks.

## What changes within each triple

| Variant | Visitor request | Board |
|---|---|---|
| original | Authored request with the assigned names | Initial placement and storage order |
| swapped | Corresponding new names for the same physical objects | Every label moves to another object. Colours, shapes, positions and storage order stay fixed |
| permuted | Identical to original | The same objects with the same labels and coordinates receive different storage indices |

Each goal's zero-based `target` identifies the node or arrow source in that row. An arrow also has a zero-based `to`. A colour change specifies a canonical `value`. An inspection asks about the named node without editing it. The target on a remark records which label was mentioned. A remark requests no inspection or board change.

Only the prepared board and the normal reading of the visitor's message belong in inference. Keep variant IDs, labels of the test categories and expected goals out of the model input. Compare real calls and resulting states. Report failures by variant and how many roots retain the right outcome on all three. A perfect lookup provided with the intended label is a separate tool check. No prediction or training was performed to construct these cases.

From wireVM-webmeet, run `node tools/simulation/lookup41/transfer.mjs` to verify exact bytes, distinct roles, remapped indices and invariant physical outcomes. The `--write` option only creates an absent file. Preserve all cases, including failed readings.
