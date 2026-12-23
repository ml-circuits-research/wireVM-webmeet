# Source-first supervision for directed arrows

**Training only.** The original training packs mix two ways of choosing a
first lookup. The operational question is whether following the edge from its
source reduces direction errors when the author names its destination first.
No reader, inference path, parameter rule or benchmark changes in this arm.

## What was measured

[Physical audit and receipts](../../../tests/lineage/simulation/orientation119/audit/)
cover the union of the signed order74, blend86, pairs96, paths100, rectangle108
and repair112 schedules. The rows are visible training material. Every arrow
is counted. An ordered pair requires two immediately preceding lookups whose
recorded `draw.outcome` objects match the actual directed endpoint addresses.
Other lookup counts and unresolved outcomes are reported separately.
"Text says destination first" requires two unambiguous, nonoverlapping exact
SOP spans for the supplied query handles. Repeated, unavailable or overlapping
spans remain separate. No visitor words or annotations enter a live decision.

| Training rows | All arrows | Source lookup first | Destination lookup first | Text says destination first, source lookup first |
| --- | ---: | ---: | ---: | ---: |
| order74 | 34,008 | 29,917 | 16 | 357 |
| pairs96 additions | 1,433 | 1,433 | 0 | 715 |
| paths100 additions | 23,844 | 15,454 | 0 | 5,037 |
| rectangle108 additions | 1,098 | 358 | 740 | 0 |
| repair112 | 55,973 | 51,142 | 756 | 3,673 |

The counts come from `audit/report.json`, SHA-256
`f86463234aead7e454f953d4af984fb90ab83402f925df45b976f8d09db5efba`.
The table uses the actual objects in successful outcomes, regardless of
lookup strength. In the frozen audit the auxiliary `strict` counter checks
`skipped` as an atom. The editor records skipped tokens as strings, so the
counter can overstate strong evidence. The independent VM replay checks all
skipped fields and rejects any weak result in the intervention.
The separate `strength.py` check inventoried both representations across
the physical packs. It found **zero affected counts** in all six schedules.
The three guessed matches in repair112 were already excluded from its
auxiliary strict count. The signing hash of `runs/orientation119/a/audit/strength.json`
is `89b5ac2c0ed32a8dd5efd20dcd6e85e3768f7f67fa552b940a0af18fef43d87b`.

The rows overlap across schedules. In rectangle108, 739 of the 740
destination-first queries have an unambiguous destination-first mention.
One has a repeated span. The paired consistency114 subset accounts for 446
destination-first and 267 source-first arrows.

The audit compares the exact visible prefix before the first lookup using
the ordered symbol types, atom features, role edges and catalog, independently
of dictionary numbering. Identical prefixes across physical packs occurred in
662 groups out of 68,101 positive-weight examples with matched operands.
No such group required opposite lookup orders. This detects exact structural
collisions only. Similar phrases and different boards can still receive
different conventions. The audit leaves raw case text out of its reports.

## Why order can change without reversing an arrow

[The older edit builder](../contrasts74/world.mjs) emits the source first.
[The path verifier](../paths100/verify.mjs) enforces the same order for
pre-existing nodes. [The rectangle builder](../rectangle108/design.mjs)
swaps the two lookups in its destination-first assignment. In both designs,
the final arrow points to the actual board IDs. Those references do not
depend on which object the model looked up first.

A valid live node ID can be used again in the same transaction. The VM
checks its type and presence in the current scene. In paths100 additions,
3,445 repeated uses of new endpoints pass their handles directly. All
4,340 repeats of pre-existing endpoints have lookup records. A fresh lookup
can carry essential focus, ambiguity or relation evidence. Reusing an ID
after an ambiguous lookup, a removal or a revision change would need fresh
proof. This experiment keeps every lookup, including repeated ones.

## Intervention and limits

Start at the same order74 wireVSS archive as repair112. Keep all 233,128
rows, all 18 long102 input patches, all sample weights, argument and action
masks, positions, menu and batch ordering. Only the five rectangle108 packs
receive siblings. All other packs stay unchanged. The 16 historical
destination-first examples in `trunk59/s1/bound54-exchanges-v1` stay intact.
This is a single-cohort intervention.

For each of the 740 changed rows the recorded editor replays both programs
on the same original board and reading, with weights disabled. It checks
unique unguessed results and the same lookup bases in reverse order, fixed
arrow IDs, scene, revision, focus, undo stack, response text, response reading
and exact exchange. The original reply reading is reused only after matching
the actual generated text. Only the changed rows go through the training
encoder. The code verifies the causal input, the terminal arrow and STOP
suffix, and every untouched record. Two query addresses per changed row are
exchanged. Their intermediate observations are re-encoded accordingly.

### Reproduction

Submit these commands from the repository root through pworker. Use the
source versions in each proof. The four audit jobs use distinct first packet
indices 0, 1, 2 and 3. The five build jobs also run independently. A new
experiment needs separate bindings if any pinned source changes.

```sh
py="$HOME/nlp-venv/bin/python"
dir=tools/simulation/orientation119
node --test "$dir/swap.test.mjs"
"$py" -B "$dir/test_order.py"
for i in 0 1 2 3
do
  "$py" -B "$dir/audit.py" a "$i" 4
done
"$py" -B "$dir/audit.py" a --collect
"$py" -B "$dir/strength.py" a
for i in 0 1 2 3 4
do
  "$py" -B "$dir/build.py" a "$i"
done
"$py" -B "$dir/schedule.py" a
```

The project owner then runs the usual independent coverage inventory with
`tools/simulation/contrasts74/coverage.py orientation119`. Its visible
control totals remain outside training. Verify the signed schedule and
unchanged typed pattern counts with
`"$py" -B "$dir/schedule.py" a --check`. The five sibling packs are under
`runs/orientation119/a/packs/`. The editor proofs, replayed training rows and
encoder traces are under `runs/orientation119/a/changes/`. The original IDs,
parent families and before/after label hashes are linked by
[changes.jsonl.gz](../../../tests/lineage/simulation/orientation119/changes.jsonl.gz).

The [signed schedule](../../../tests/lineage/simulation/orientation119/schedule.json)
has SHA-256 `fb5b91d34659deb9601dffc78eebb1ba7acf6489d8a68187398bcef094863ab6`.
All 740 swaps passed. Coverage is unchanged and both
`patterns.tsv.gz` files have SHA-256
`0f067963f0e3d6a01ae1958d3456684c104bd4a9aa6e3b4915cfcf1c7851bdaf`.

For a separately authorized fit, register the history comparison against
repair112 in `mass38/drawing-studies.json` and include it in both inherited
length grouping and the epoch-hash check in `mass38/train.py`. Use
`"$py" -B tools/simulation/mass38/train.py wireVSS orientation119`.

### What could flatter the result

A higher score against the source-first labels alone could reflect the
changed convention. Exact address agreement on these training examples
cannot demonstrate better drawing. Compare free-running directed edges on
the same requests and the same boards before and after. Separate reversed,
missing and unrequested edges. Keep source-first and destination-first wording
separate, including cases with an unrelated opening remark. Measure complete
boards and changed behavior on other operations. The two verified lookups
are training supervision, never evidence that the model selected them.
