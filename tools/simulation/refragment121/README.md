# Train on the groups that the live projector actually produces

This is an opt-in wireVSS training comparison with paths100. It uses only
existing verified paths100 training families. It creates no new visitor
messages, no benchmark cases and no inference-time rule. A frozen boundary92
projection runs on the original whole reading without any goal labels. The
offline teacher subsequently assigns complete typed goals to compatible
groups and replays them. The eventual policy remains responsible for every
operation, pointer and STOP.

[remaining120](../remaining120/README.md) diagnosed why the two training
representations can miss the actual input. Some messages stay intact, while
others contain several complete goals in one live transaction. The earlier
trajectory taught each author-defined part as a separate transaction after
independently reading that piece of prose.

## What crosses a live boundary

`tools/simulation/load.mjs` wraps each model run in `active.remember`
before the circuit layer is installed. `models/common/circuit-policy.mjs`
passes each successful transaction's **committed** session to its successor.
The final assembly coalesces undo history only after the parts have run.
`models/common/exchanges.mjs` supplies input4 with the current world, previous
user and assistant syntax in chronological order, then the current reading.
`wireVMTools/profiling/sequence.mjs` records the visitor's actual scoped
syntax. The reply is the committed presentation passed through the registered
SOP reader. The next part receives it even though both parts came from one
visitor turn. The joint93 option adds no extra support graph or inferred
link to a preceding part. Failed and cancelled steps do not commit.

The new teacher passes each live array of closed SOP graphs directly to
`request`. Flattening them to a single graph or re-reading a substring
would change the bindings. The stored evidence includes the actual readings,
before and after digests, focus, real reply, reply SOP, receipt stream,
typed targets, history digest, number of visitor and assistant wires,
and query digest. These examples end at the last part of the original
message. They cannot establish how a later visitor would continue after an
error. No invented later exchange is supplied.

## Selection and safety checks

1. Verify the signed paths100 schedule, original ten training packs and
   source traces. The family shards and exclusions must agree with the
   original schedule. All 7,412 whole rows stay in place. The five original
   pieces packs are retained in their original directories for the control.
2. Re-execute all 12,119 original parts with their real history. Check the
   exact input and query digests, typed pointer positions, calls, STOP,
   lookups, successful receipts, board digests, assistant presentation,
   reply SOP and exchange digest against the archived training records.
3. Apply the unmodified boundary92 projection to the previously accepted
   whole reading. If there is only one part, replay and identify the
   existing whole row. It receives the mass of both representations.
   The training stream contains that whole row once.
4. For a split, require matching original source sequences and unambiguous
   monotone ownership by wire IDs. A part can cover several contiguous
   complete goals. A divided goal, ambiguous source, empty group, or
   unavailable whole keeps the original trajectory. Retain skipped
   coordination coordinates in the evidence.
5. Preserve every mutating operation and its arguments in order. A lookup
   can be omitted only for a handle created by an earlier member of the
   same transaction. The original verified lookup must bind that exact
   handle to the subsequent typed arrow. Other lookups are preserved
   and checked against the original outcomes.
6. Commit the candidate groups in order through the real executor. Every
   group must reach its expected board and focus, preserve all created IDs
   and match the lookup receipts. Original arguments must be reachable.
   A missing pointer leaves the entire original trajectory in place, even
   if earlier candidate groups succeeded. Other unexpected implementation
   or replay errors abort the lane. A failed trial never supplies a prefix.
7. Use the original `fit.pack` and symbol binding machinery to encode the
   verified input4 trajectory. Re-check every target, slot type, pointer
   range, history length, input trace and stored matrix before scheduling.

The snapshot was `runs/review/projection121/wireVM-webmeet`. Its adjacent
`contract.txt` lists `9f5fcc591bb03a810c6d416d5009af86d1b5f7e6` and
`504f0951c4631bb68c435711304c04d9b4704ed9`. Each lane records all relevant
source hashes. The snapshot differs from the original paths100 authoring
collection in four code files, `models/common/exchanges.mjs`,
`wireVMTools/common/vm.mjs`, `wireVMTools/diagram/draw.mjs` and
`wireVMTools/diagram/parameters/target.mjs`. The original training
settings, typed observer, input4, current source order, nominal spans,
partial results and discussion focus are used. Training rejects symbolic
corrections. The evidence establishes exact behavior on the replayed
reference steps. It does not assert source-byte identity or equivalence
with every correction available at inference.

## Observed replay

There were 3,587 multi-goal trajectories from verified training data.
The counts below concern input construction only. They are unrelated to the
2,307 development assignments in networks115.

| Disposition | Situations | Original parts | Selected parts | Original decisions | Selected decisions |
|---|---:|---:|---:|---:|---:|
| Live part combines two or more goals | 1,533 | 6,167 | 4,365 | 25,093 | 21,829 |
| One existing whole input | 1,172 | 3,065 | 0 | 12,046 | 0 |
| Boundaries aligned, real readings substituted | 461 | 1,417 | 1,417 | 5,600 | 5,600 |
| Original trajectory retained | 421 | 1,470 | 1,470 | 5,964 | 5,964 |
| Total pieces | 3,587 | 12,119 | 7,252 | 48,703 | 33,393 |
| All verified whole inputs | 7,412 | 7,412 | 7,412 | 46,360 | 46,360 |

Among the 421 retentions, 354 had a goal split by the live projector,
32 lacked a verified whole row, 31 had different source sequences, and
four lost required pointers. Two pointers were creation names and two
were lookup queries. The 5,782 newly projected steps cover 4,134 groups
of one goal, 1,510 of two, 123 of three, 14 of four and one of five.
2,009 of these transactions contain several closed SOP readings.
3,788 carry newly replayed earlier exchanges. Consolidating transactions
made 1,462 lookups unnecessary because their objects had just been created
in the same transaction.

### Loss and source keys

The old whole and parts trajectories had unit weight per supervised
decision including STOP. For a projected trajectory with D reference
decisions and d active decisions, every active decision gets D/d. The
corresponding whole input retains weight one. When the live projector
keeps one part, its already verified whole input with W decisions instead
gets (W+D)/W, with no duplicate part. Every retained trajectory keeps weight
one. No other source or label changes.

Across all 7,444 situations the paths100 portion changes from 95,063 to
79,753 physical decisions. Total decision mass stored as float32 is
95,063.0002424717. The largest absolute per-situation rounding difference
is 0.000001430511474609375. Weighting preserves the sum of coefficients,
not the loss values, minibatch order or gradients. The distribution of
operation types and the number of updates can change.

The schedule uses 132 sources, 238,648 rows, 1,142,448 graded decisions,
and the 477 inherited masks. Its final ten source IDs are
`mass38/paths100-whole-0` through `mass38/paths100-whole-4`, followed by
`mass38/refragment121-pieces-0` through `mass38/refragment121-pieces-4`.
Each gets its own weight file relative to `tests/lineage/simulation`. The
other 122 sources remain unchanged. The inventory still contains 2,289
observed patterns, 8,511 absent patterns and two visible-only patterns.
A matching pattern inventory does not imply matching utterance coverage.

## Reproduce and archive

Run from the normal `wireVM-webmeet` checkout. Use the registered worker
for each CPU lane and for training. The source snapshot must contain the
original JS and Python helpers and sibling reader assets. The commands
expect a fresh destination for each result. Existing packed sources are
never overwritten. On a checkout with completed packs, use `verify.py`.

```sh
C=tools/simulation/refragment121
S=runs/review/projection121/wireVM-webmeet
D=runs/refragment121-a
node --test "$C/align.test.mjs" tools/simulation/remaining120/features.test.mjs
for i in 0 1 2 3 4
do
  node "$C/replay.mjs" "$S" "$D" "$i"
  python -B "$C/pack.py" "$S" "$D" "$i"
done
python -B "$C/schedule.py" "$S" "$D"
python -B tools/simulation/contrasts74/coverage.py refragment121
python -B "$C/verify.py"
```

The five numeric lanes may run concurrently. Give each lane one writer,
and finish all five before the schedule. The historical coverage command
reads the previously designated visible controls for inventory only.
The selection, replay, packing and fitting inputs use no control wording.

Training uses the existing `mass38/pworker/order74.md` job once its enum
allows `refragment121` and the entry in `mass38/drawing-studies.json`
specifies control `paths100` and kind `contrast`. Both the trainer and
the profile refit discover the study through this registry. The inherited
source archive is order74, SHA-256
`8220e1b6ab3a43d53ee602a001b4609b36d30a99a1806f6cdaef1dc7b6671048`.
Use the actual new sequence lengths for batching. Record the joint and
calibrated archive digests and all per-epoch scheduling hashes separately.

Retain `tests/lineage/simulation/refragment121/` in full, including
the ten `.f32` files and `patterns.tsv.gz`. The ledger maps all 7,444
situations to original and selected contributions. The per-lane
`$D/lane-N/report.json` pins the snapshot and source hashes, `header.json`,
`evidence.jsonl.gz` and `encoded.jsonl.gz`. The five new
`runs/mass38/refragment121-pieces-N/proof.json` files pin the matching
`input4.npz`, `input4.json`, `input4.jsonl`, overlap and packer hashes.
Preserve those raw evidence streams and the matched input sources or
their independently verified archival copies. No public assets change.

| File | SHA-256 |
|---|---|
| Original paths100 schedule | `e259f1af85b746c7ffa40ec65c58d63a3eb83cd7e6b303625661a4cb72fbc536` |
| Matched schedule | `34ecf41219de0ce75a6012f14f4dc755ca88b5cf5e7c21da2292834d4a60b0a1` |
| Pack selection | `a8549a7377094150521cee53ff6d449ff1de3cc3f44e9bea045daef6e9fa6b3b` |
| Inventory | `f585848a67d663fb87abf95899f4e7cba27ad2dc9ba82d8a82e961ff0e382dd7` |
| Situation ledger | `10faf9406e65880228d3dda53632184ae1c5f4bc973a22f0a194e6de2965c826` |

## What could flatter these results

The teacher knows the true program, gets the correct previous state and
replays only previously verified families. Consolidation can remove hard
lookup and STOP decisions. The authoring process itself constrains wording.
The 421 retained cases still use authored boundaries. Counts and clean
teacher effects certify the supervision. Only a separate free-running
comparison can establish whether the policy makes better diagrams.
