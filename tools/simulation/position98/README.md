# Position transfer on existing training drawings

This is an offline data experiment. It asks whether changing which live handles
represent the same objects helps the policy learn which subject or endpoints a
visitor meant. The source and its one extra view share the original coefficient
of every supervised decision. All source rows remain in training.

The frozen control is
[pairs96](../../../tests/lineage/simulation/pairs96/schedule.json). It contains
223,984 rows, including the entire blend86 schedule and the 6,943 admitted
contrasts96 alternatives. Only 17 ordered, authored training packs participate
in the intervention. They have a recorded initial board, visitor wording,
ordered syntax, original editor receipts, planned effects and assigned families.

| Source | Zero edits | One edit | Two edits | Three edits | Four edits | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| connections86 | 1,143 | 8,205 | 1,715 | 1,391 | 282 | 12,736 |
| renames86 | 755 | 4,253 | 535 | 517 | 0 | 6,060 |
| contrasts96 | 3,493 | 3,450 | 0 | 0 | 0 | 6,943 |
| All source turns | 5,391 | 15,908 | 2,250 | 1,908 | 282 | 25,739 |

These counts come from the preflight join in `prepare.py`. An edit means a
committed arrow, rename, property change, scale operation or creation. A lookup,
inspection or remark has zero edits. An inspection can still establish focus.
Every scheduled mask in this scope includes all calls and STOP.

## What changes

1. Join the visitor's full training situation to the original action plan, actor,
   family, pack row, masks and earlier turn receipts. Keep the actual profile
   opener, assistant question and previous inspection where present. The profile
   opener is context only. No extra profile or knowledge labels are added.
2. Run the assigned calls on the original scene. Require identical current
   soplang-nlu syntax, source coordinates, input features, typed pointers,
   receipts, committed board bytes and focus. Require a reproduced transcript,
   including the actual assistant reading and any pending question. A previous
   inspection may reorder JSON keys, so both semantic scene equality and the
   previous commit's exact digest are checked.
3. Use a deterministic cycle to change node creation order. Build the alternate
   world with actual editor constructors and transitions, creating all nodes
   before edges. Restore the original layout membership in the corresponding
   identities, including on boards with a manual layout. Rebuild arrows from
   the new start and end handles. The setup is imported as an initial scene at
   the original neutral revision. Its construction is outside the visitor's
   action sequence and supplies no extra history, tasks or temporary objects.
4. A second, independently seeded cycle can exchange horizontal positions.
   This requires a complete, unique playback of non-spatial lookups by name,
   explicit property or existing focus. A positional plan, ordinal, relative
   lookup, uncertain evidence, inspection, creation or unpaired remark keeps
   its exact geometry. Creating a node on an empty board has no possible
   alternate creation order. The original stays alone at full weight.
5. Remap only typed target, source and destination handles. Keep literal values,
   SOP, mention order, subjects, operation sequence, current focus and local
   output references. Execute all calls again on the alternative. Verify every
   lookup and edge direction, the mapped full scene including geometry, every
   result receipt, the exact next focus and the pending profile state. If a
   position swap cannot pass, retain the failure and try the same ID change
   with fixed coordinates once. No situation receives two added views.
6. A complete edit and remark pair uses one board transformation. Every turn
   of an inspection and follow-up shares the same transformation. A failure
   anywhere keeps that full group in its original form. Previously admitted
   singletons keep their original status. Family assignment never changes.
7. Independently check these records in Python. Run the normal input4 joint
   encoder on accepted siblings. Compare its gold array, including every
   parameter, against the actual replay labels. Keep the standard menu and
   prior checkpoint. The inventory reuses frozen aggregate control counts and
   applies the existing typed coverage logic to the new training packs.

The archived plan acts as a teacher in both replays. The policy has no loaded
weights here. The rVSS reader runs only through the worker. A verified sibling
is evidence about a training label. Accuracy still requires a separate run
with a learned policy and an independent grader.

## Worker commands

Run from `wireVM-webmeet` using pworker. All paths are relative to the repository.
Start from fresh output directories. The second argument to preparation controls
the number of worker lanes. It never samples or truncates the source data.

```sh
python3 -B tools/simulation/position98/prepare.py runs/position98/work-b 6
```

For each lane `N` from 0 through 5 run the following two commands in order.
Lanes can proceed in parallel. Wait for the final `lane-N.json` header before
packing the lane. The archive streams while the worker is active.

```sh
node tools/simulation/position98/replay.mjs runs/position98/work-b runs/position98/replay-b "$N"
"$HOME/nlp-venv/bin/python" -B tools/simulation/position98/pack.py runs/position98/work-b runs/position98/replay-b runs/position98/packs-b "$N"
```

After all lanes have produced their pack proofs, use the following command.

```sh
"$HOME/nlp-venv/bin/python" -B tools/simulation/position98/schedule.py runs/position98/work-b runs/position98/replay-b runs/position98/packs-b
```

Append `--check` to the pack and schedule commands to recheck existing outputs.
The assembly script refuses changed source hashes, incomplete families, duplicate
source rows, masks, a different operation menu or a mismatch in any target.
It creates a schedule and inventory only. Training and publishing are separate
decisions.

## Auditing the results

* `runs/position98/work-b/manifest.json` has the original counts. The companion
  `sources.json` has repository-relative paths and SHA-256 records for every
  source, plan and scheduled pack.
* `runs/position98/replay-b/lane-N.jsonl.gz` records each whole training group,
  original and alternative lookup evidence, role links, coordinates, lossless
  emitted source turns, omissions and any reader drift. A failed record still
  points back to every original row. The previous failed preflight was retained
  separately under `runs/position98/work`.
* `runs/position98/packs-b/lane-N/ledger.jsonl.gz` accounts for every original
  turn. The key is the source pack and its zero-based row. Each record gives
  the family and pair, program mask including STOP, previous focus, variant row,
  original and alternative coefficients or the reason for omission.
* `tests/lineage/simulation/position98/packs.json` summarizes the admitted turns,
  zeros and multi-edit cases, families, active questions, prior lookups, role
  identities, source ordering and physical rank changes. For arrow arguments,
  `diagnostics.links.sourceStoredFirst` counts the source handle preceding the
  destination in storage. `sourceAtLeft` counts the physical order and
  `sourceFirstInLayout` counts the editor's layout order. The three can differ.
  The recorded value of `last` means that the most recent completed lookup
  selected this same live object. It makes no claim about an implicit linguistic
  dependency. Repeated matching outcomes remain visible in `prior`.
* The schedule, weight files, inventory and pattern counts sit beside that
  summary. All pre-existing packed inputs and their masks stay byte-identical.
  Each admitted source and its variant receive 0.5 apiece. Each omitted row
  keeps 1.0. The inherited trainer's `weightedDecisions` field counts only
  packs with explicit scale files. Its increase reflects newly explicit weights
  on old rows. The total coefficient across each original and sibling is
  unchanged, including each operation and STOP.

## What the experiment cannot establish

The data reuse the same visitor messages, families and answer plans. They
supply extra states and handle assignments without adding independent wording.
The frozen plan and editor receipts can verify typed evidence and state
transitions. They cannot certify every nuance of a writer's prose. The extra
physical batches change the optimizer path and sample order. Equal loss
coefficients do not imply identical gradient updates. A difference against
pairs96 therefore measures the full intervention. Separating creation order
from physical order would require matched training arms. The untouched
positional cases still test remapped handles at fixed ranks.
