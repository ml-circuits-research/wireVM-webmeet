# Open data split report

Run `python3 -B tools/check-splits.py` from wireVM-webmeet. Compare stdout with [splits.json](splits.json). The [split policy](../../models/splits.json) selects only the original editor and capability shards. The existing reader verifies all their source digests. The new clarification branches, the old visitors and other inspected cases are development only. No sealed content is available here.

The counts include context rows in conversations, but only targets in the operation distributions. A single message can require more than one operation. The counts describe the original labels, before the typed translator combines or rewrites operations. The weak-label arm adds both historical grammar sources. The comparison of text against training includes those two sources.

Equality is literal, including case and punctuation. Equal strings can refer to different initial worlds and different expected effects. This check reports reused wording. It says nothing about paraphrases and does not change any original grade. The continuity rows here are the generated editor and four supplements. The Sol archive has a separate selection and is not included in these counts. Every named panel is open development data.

## Historical scope and verified preparation

Run `python3 -B tools/check-recipe.py` to reproduce [recipe.json](recipe.json). It counts targets, excluding context, on the four archived supplements and the common editor. It uses the relative presentation counts from [the archived builder](../../history/experiments/compare/prepare.py). A match on these counts does not verify the order, optimizer or continuation examples of either released model. The misc count includes every target from every conversation depending on a misc operation.

[prepared.json](prepared.json) is the output of the two commands below at commit 2426cf0, through pworker jobs gpu-c3859436724a and gpu-272cdbc58a50. The verifier checks both strategies, target order, lengths, argument bounds and the single final STOP on each turn. It counts translated calls. The first command materializes arrays and does not update any learned parameters. Reproduce against the specified revision because the preparation includes all provider source hashes, even presentation labels. The precomputed arrays are local build products.

```sh
python -B models/train.py --prepare-only --workers 7 --experiment verified --out runs/editor-verified-prep-v1
python -B tools/check-prepared.py runs/editor-verified-prep-v1 verified
```
