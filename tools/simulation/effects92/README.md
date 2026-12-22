# One edit and one add

Replace five policy choices with two. Keep the number of calls unchanged in
the first experiment. The available ordered examples support that comparison.
They do not yet support a claim that grouping writes improves results.

## Evidence

[Raw audit](../../../tests/lineage/simulation/effects92/blend86.json) ·
[assigned training rows](../../../tests/lineage/simulation/blend86/schedule.json) ·
[reader for the packed labels](inspect.py)

The audit counts each of the 217,041 assigned blend86 rows once before weighting.
It checked 1,044,053 supervised decisions including STOP, 1,289,947 arguments
and 477 masked calls. The source labels were already used for training.
No policy ran. This is a coverage count, with no benchmark examples or scores.

| Existing call | Calls | Proposed typed arguments |
| --- | ---: | --- |
| set | 97,555 | edit(target, property, value) |
| rename | 37,229 | edit(target, labelNonempty, name) |
| scale | 30,017 | edit(target, sizeStep, direction) |
| node | 22,828 | add(label, name) |
| shape | 851 | add(shape, shapeValue) |

These calls occur in 111,811 programs. Of 164,801 edits, 157,357 immediately
follow a successful unique lookup of that exact target. Keep find and the
model's object pointer. Keep all 105 input-supplied property pointers on
edges. Limit their interpretation to existing validated properties.

The table is a deterministic conversion of typed training labels. Reserve
distinct public field identifiers for nonempty rename and relative size.
The latter retains 15,269 grow and 14,748 shrink choices. Named size resets
custom dimensions. A step can scale existing dimensions. Clearing an edge
label with set must remain distinct from renaming it.

## Proposed contract

Use one joint policy and the existing next-operation, argument-pointer and
STOP objective. The model selects every target, field, hint and constructor
kind. Both tagged constructors fit two slots. An explicit label creates a
named node. Shape alone requests the existing collision-free automatic name.
Remove the five overlapping choices from the active menu together. Keep their
implementations as typed editor primitives, with direct calls from the chosen
operation. Never dispatch a second tool.

For optional initialization use four slots in the same add signature,
`add(seedKind, seed, initialField, initialValue)`. The policy selects absence
or one property and its value. The current compiler requires every slot.
A fixed-width fallback uses an explicit typed absence symbol in both last
positions and rejects inconsistent pairs. No absent field may be filled
from wording. Until absence and initialization can both be taught, use the
two-slot constructor followed by explicit edits. Two generic property pairs
on an existing object need five slots including the target.

## Where grouping stops

- 163,427 rows have assigned source coordinates. Another 53,268 are earlier
  packs and 346 retain a legacy reading. Earlier packs can still contain SOP
  wires. All 851 automatic shape creations lack assigned coordinates.
- The audit found 349 consecutive creation runs on the new node and 883
  separate runs editing the same object. All lack assigned coordinates.
  The structural upper bound is 376 plus 883 fewer calls. **Zero** passed
  the ordered evidence check. Another 1,130 adjacent edit pairs address
  different objects. Never merge across a lookup, another task or a target
  change. Preserve repeated properties in order.
- Recover the original readings and replay the 349 creation runs first,
  including 274 named nodes followed by shape and 27 followed by shape and
  colour. Check label collisions, changed dimensions, automatic layout,
  IDs, revisions, focus, partial failure, undo, linked views, replies and
  later explanation. A successful creation followed by a rejected edit
  cannot silently become an atomic failure.
- Keep destructive actions, undo, redo, reset, selection, questions and pending
  confirmations explicit. A tool may refine only its chosen parameters. An
  unresolved contradiction must retain clarification and the original hints.

The counts describe the current mix of writers and packs. They cannot show
that a smaller menu helps the policy choose an edit. Compare matched fits on
fresh cases, reporting operation choice, arguments, final board and unwanted
edits separately.

Run from the repository root with `python3 -B tools/simulation/effects92/inspect.py`.
The script reads local training packs and writes JSON to standard output only.
