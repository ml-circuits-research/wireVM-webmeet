# Training roster for contrasts96

Use `contrasts96` for writing and replay. The earlier `pairs96` directory is
an immutable draft. Its allocation was a dry run. It includes a theme that
the older split reserved for development. Never dispatch that allocation.

## Build and verify

Run the following from `wireVM-webmeet` in the training workspace. The
commands require the archived schedules, training packs and sibling
`sop-llm-dataset` repository. Use the same Node environment as the generator.
The executor opens without learned weights. No model makes decisions here.

```sh
node tools/simulation/pairs96/roster.mjs
node tools/simulation/pairs96/roster.mjs --check
WEBMEET_ROSTER_TEST=1 node --test tools/simulation/pairs96/{design,roster}.test.mjs
```

The first command verifies the draft and builds the roster, preserving each
retained program byte for byte. It replays every replacement in the real
editor. The second command reconstructs all retained and replacement plans,
checks their executor receipts and compares every generated file byte for
byte. Neither command overwrites a different existing artifact.

## How the split is applied

The source and output directories live under
`sop-llm-dataset/datasets/common/simulation/batches/`. The source is
`pairs96` and the output is `contrasts96`.

1. Follow the pinned `blend86` schedule, its parents, its earlier selection,
   the available pack overlap records and `find39` family reservations.
   An explicitly pinned pack lock must exist. Older packs without a lock are
   listed separately in `roster.json`.
2. Reserve every held-out family before choosing any new theme or assigning
   writers. Both members of an affected pair stay in the draft.
3. Keep the same independently enumerated factor combination and packet
   position. Choose a fresh ID and a training theme with minimum use, breaking
   ties with a reproducible shuffle. Build a new world and both programs.
   No text or object from a held-out world is used to construct a replacement.
4. Check that every edit has one alternative remark on the same board. The
   remark acknowledges the topic and leaves the scene and focus unchanged.
   Prior selections and later reference checks are separate diagnostics. They
   never become extra user turns or training actions.

## Audit records

- `roster.json` pins the input, original dry allocation and all inherited
  locks. For each withheld pair it records zero-based positions, source
  hashes, the reason and replacement IDs and keys.
- `plans.jsonl.gz` contains the exact programs, before and after hashes,
  typed arguments, expected changes and subsequent reference checks.
- `choices.jsonl.gz` records the family, factor row, seed and chosen theme.
  Replacement failures are in `attempts.jsonl.gz`. Original failures stay
  in the pinned draft.
- `tasks.jsonl` contains one editing situation and its alternative remark per
  row. A writer packet contains 50 pairs and exactly 100 distinct plan IDs.
- `coverage.tsv` includes all factor combinations, infeasible cases, deficits
  and verified counts. Frame and style describe the writing assignment.
  Actual wording, policy accuracy and generalization require separate checks.
- `allocation.json` and `manifest.json` bind the author input, code and
  receipts. Repeated empty-board acknowledgements with distinct proposed
  names are counted separately from distinct state and call programs.

Use the downstream overlap checks on authored text before fitting. A clean
typed roster alone cannot establish that future wording is absent from
development data.
