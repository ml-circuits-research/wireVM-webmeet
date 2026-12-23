# One name or a number of nodes

This is an isolated drawing experiment. All counts below refer to inspected
training records or forced typed calls. No VSS decision is credited here.

The model selects the existing `tool.draw-node` and a single pointer. A
`vm.value` pointer still names exactly one node, including a literal such as
`5`. A current `vm.num` pointer selects that many default nodes in one edit.
The command, argument, any later edits and STOP remain policy decisions.
The tool publishes the complete object set, one revision, all changed views
and a final focus. Capacity failures reject the whole operation.

`quantityInputs` projects each positive safe cardinal on a current SOP nominal
head or dependent. Existing typed numbers take precedence. Otherwise the
projection accepts canonical decimal digits or an exact normalized entry in
the 103 positive cardinal facts of `w.lang.en.number`. Every candidate remains
available across the full menu, independent of its meaning in context.
There is no arithmetic over totals, no compound-number grammar and no
inferred count when the policy points to a name.

## Frozen inputs

The contract digest is `26707512e777d29415b768ac7e6692295582ace18ecaa3a7a90e7681cc0f79ac`.
`sources.mjs` binds the prior dataset, shipped runtime, number schema, world
schema, number shard and contract version. The menu contains the same 239
constants, 72 actions including STOP and four argument positions. Class 47
is appended only to the domain of `tool.draw-node.name`. Training headers
omit the class names, as in `tools/context/encode.mjs`. The separate header
stores the ordered names and catalog for exact runtime checks.

`overlay.py` reads the original pairs96 schedule
`47e93ea3f22aeb79c0ef22ac25924ebd0d31d8c9bb1d3f951ba3bc13206ee7dc`.
It recovers each recorded syntax by hash, verifies each nominal and slot
against the packed atoms, and inserts current numbers after the last
`profile.live-source`, before the first decision. It shifts later pointers
and graph addresses, including references to earlier outputs. Old calls,
masks, weights, physical packs, row order and histories are preserved.
`check --vectors` reverses the shifts and verifies the old bundles.
The compressed receipts store only additions. The loader rebuilds one
in-memory pack at a time. Do not reuse the original query hashes as hashes
of the changed prefixes.

Run from the repository root on a CPU worker. Each build needs a fresh path.

```sh
export OPENBLAS_NUM_THREADS=1
PYTHON="$HOME/nlp-venv/bin/python"
Q=tools/simulation/quantity100
node --test "$Q"/*.test.mjs
node "$Q/coverage.mjs"
"$PYTHON" -B "$Q/overlay.py" smoke runs/quantity100/smoke
"$PYTHON" -B "$Q/overlay.py" build runs/quantity100/pairs96
"$PYTHON" -B "$Q/overlay.py" check runs/quantity100/pairs96 --vectors
"$PYTHON" -B "$Q/test_adapter.py" -v
"$PYTHON" -B "$Q/controls.py"
"$PYTHON" -B "$Q/roles.py"
```

The built receipt `runs/quantity100/pairs96/overlay.json` has SHA-256
`437532734682a0142cf107b2fb13f63e31cf3ed8391358424e640451c4da1256`.
Its 122 training packs contain 223,984 rows and 1,062,695 active decisions,
including STOP. There are 54,779 options across 42,310 rows, including
11,970 digits and 42,809 number words. In 9,825 rows the policy sees more
than one option. Controls include coordinates, dimensions, distances, bar
amounts and distractors. Among 5,324 node creations with a numeric option,
none points to that same literal as a name. Add independently verified
examples for this distinction before interpreting accuracy.

`coverage.mjs` audits the earlier counted-shapes-v1 training labels. Of 108
turns, 76 expose a unique matching increment, including 27 digit and 49
word forms. Those 76 forced calls create 400 objects and reproduce the
archived board and focus after normalizing one revision per call. Three
turns have repeated matching values, 17 only give the final total and 12
lack a supported cardinal. The audit starts each turn on its recorded
predecessor. Current-reader replay must recompute each pointer, keep rejected
cases and obtain fresh replies and histories from the real executor.

## Opt-in integration after the current receipts are released

1. In `tools/simulation/fit31/encode.mjs` and `tools/simulation/load.mjs`,
   call `await install(active,await fixtures())` from `runtime.mjs` and
   `sources.mjs` after the ordinary frozen input4 policy, before encoding or
   loading the network. Enable only for a dedicated quantity experiment.
   Preserve source order, the existing observer and the reply reader.
   For a browser build compile the same checked numeric facts and contract
   into the released assets. The offline fixture loader uses Node and local
   training metadata and must never be included in the browser.
2. In `wireVMTools/common/vm.mjs`, after normal link and evidence checks,
   run `const q=c.quantity?.prepare(inputs)` on every request. Register
   `q.added` in memory and inputs with the usual duplicate and capacity
   checks. Never accept numeric pointers through `provided`. Before argument
   validation use `q?.accepts(type,'name',mem.get(args.name),mem)`. Allow
   that one additional type only for the name slot when this returns true.
   Immediately after the usual call registration use
   `q.apply({by,mem,scene,history,put})` for this form and copy the returned
   scene, focus, revision, matches, pending and response. Log its receipt.
   Validate the actual writes with `q.check(results,mem,writes)` for this
   form. Keep the ordinary edit verification, savepoint, state update,
   permissions and transaction boundaries. All other branches stay unchanged.
3. In `models/common/exchanges.mjs` preserve the existing prefix and replace
   the final input tail only with
   `active.host.quantity?.currentInputs(tx.inputs,live) ?? [...tx.inputs,...live]`.
   A live parity run must compare real encoder features and pointer indices
   against the overlay before a fit.
4. For the new fit in `tools/simulation/mass38/train.py` instantiate
   `q=quantity100.adapter.Training()`, then
   `info,state=q.parent(info,state,digest(parent))` after unpacking order74.
   Preserve the usual calibration removal and causal prefix. For original
   packs use `q.data(name,info,f.Batches)` and group by `q.lengths(name)`.
   For fresh positive and contrast packs use the normal loader followed by
   `q.check_new(meta)`. Preserve all original weights and family exclusions.
   Only `vm.num.of` is new, with role code 2768582060 at index 383 and
   two zero-initialized message rows, 384 additional parameters. A positive
   row requires its own executor proof. No positive is invented from a
   distractor in the original schedule.
5. Pin `simulation.quantityMenu` to
   `b4843ac28818f404068c597249f6d36fec98260f1d8367556b29967114e6776f`
   and `simulation.quantityOverlay` to the overlay receipt. In
   `tools/simulation/lookup41/profile_refit.py` use
   `quantity100.adapter.score_menu(info,physical)` for this archive only.
   The earlier calibration prefixes stay frozen, so a live numeric request
   can have different features. The score domains and all previous address
   indices are unchanged. Preserve the new dataset and ordered role list in
   the export checks and verify runtime / Python agreement on a separate
   labeled training replay. The independent role coverage audit is not part
   of this intervention.
