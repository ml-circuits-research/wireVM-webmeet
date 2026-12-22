# Packing the contrasts96 training campaign

The [roster](roster.md) supplies the programs and board states. Claude Opus
wrote the visitor messages in 70 recorded subscription packets. The executor
replayed the assigned calls on each real SOP reading and checked the resulting
scene and focus. A verified turn demonstrates that the label is executable.
It gives no accuracy estimate for a learned policy.

## Reproduce the packs

Use the training workspace with the four active repositories and the archived
writer receipts. Run from `wireVM-webmeet`. Dispatch the collection and
encoding commands through pworker. Collection reads existing submissions
without sending a new writer request.

```sh
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/collect.py
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py groups 0 5
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py groups 1 5
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py groups 2 5
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py groups 3 5
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py groups 4 5
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py check
```

Run the five groups independently after collection has finished. Run
`check` after all five groups finish. The first collection reads the local
`runs/contrasts96/probe/contrast-*.json{,l.gz}` files. It copies every
original packet header and compressed replay body byte for byte into
`sop-llm-dataset/datasets/common/simulation/batches/contrasts96/replay/`.
The writer claims, raw answers and packet hashes remain under
`batches/backward31/subscription/opuscontrasts96/`.

For an existing build, these commands recheck the archived material and
local packs without overwriting a recorded file.

```sh
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/collect.py --check
"$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/pack.py check --verify
WEBMEET_PAIRS96_REPLAY=1 "$HOME/nlp-venv/bin/python" -B tools/simulation/pairs96/test_pack.py -v
```

## What is retained

The [collection record](../../../tests/lineage/simulation/pairs96/collection.json)
accounts for all 7,000 authored alternatives. Of those, 6,943 passed replay
and 57 failed. The retained turns include 3,450 edits and 3,493 remarks.
There are 6,932 distinct messages after whitespace normalization and case
folding. Repeated messages remain in their actual training situations.

| Pair outcome | Pairs | Retained turns |
| --- | ---: | ---: |
| Both alternatives verified | 3,443 | 6,886 |
| Only the remark verified | 50 | 50 |
| Only the edit verified | 7 | 7 |
| Neither verified | 0 | 0 |

`replay/pairs.jsonl.gz` records both program IDs, parent family, source
packet, factor combination and acceptance flags. A paired analysis should
use only complete pairs. Training includes every independently verified
turn outside reserved families. The archive also retains all rejected
attempts and their original errors.

`replay/coverage.tsv` keeps the full 4,736-row design. Of the 3,488 eligible
combinations, 3,432 have a complete pair, 3,439 have a verified edit and
3,481 have a verified remark. Counts by frame refer to the writer’s assigned
frame. Actual message style still requires a separate reading.

## Evidence and boundaries

- `replay/manifest.json` binds all raw packets to the assignment, request,
  writer receipt, dispatch claim, portable reader and verification code.
- `replay/overlap.json` uses the inherited public-message index. It checks
  complete messages from all 7,000 submissions, including rejected ones.
  For multipart requests the original parts are joined before normalization.
  The report records case IDs without their wording. A match reserves the
  entire family and reports prior training exposure separately. This run
  found no exact match in the 60 indexed public files. The check does not
  detect paraphrases or inspect sealed materials.
- The five `runs/contrasts96-*/scene.jsonl` files keep whole families together
  and preserve packet order within each group. Each retained row carries
  `situation` for the original plan ID, `parent` for the family, `pair`,
  `kind`, `pairStatus`, `pairComplete`, `cell`, `packet` and `packetIndex`.
  Selection is part of the starting board. No fabricated history is added.
- `contrasts74.collect` preserves the real reply, reply syntax, focus,
  exchange hash and `expectedStart`. The latter must match the encoder’s
  reconstructed input before any call. The training targets contain the
  current program and STOP. The current reply stays outside that input.
- `fit31.prepare` creates the `input4` NumPy packs in `runs/mass38/contrasts96-*`.
  Every physical header is checked against the original `blend86` menu.
  Each trace, slot type, pointer range, operation sequence and STOP is
  checked again before the aggregate manifest is written.
- [packs.json](../../../tests/lineage/simulation/pairs96/packs.json) contains
  source entries for a later schedule and hashes the five group proofs.
  These commands neither fit weights nor alter any prior schedule.
