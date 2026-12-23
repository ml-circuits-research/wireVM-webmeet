# Can one arrow introduce its endpoints?

Review 95.5 E3 raises two different problems. The model can omit a
relationship entirely, or select a relationship whose ends cannot be
resolved. A different argument contract can directly address the second.
The first still depends on the model learning which relations to emit and
when to stop.

This is an opt-in experiment. The old programs, packs, cases and grader
remain intact. The census imports no reader or weights. The supervised
replay uses the real editor and the pinned SOP reader for newly committed
replies. The typed teacher exists only in the training harness. No result
below measures a policy choosing the new endpoint type.

## The decision belongs to the model

Keep the single existing `tool.draw-arrow` with the same two arguments.
For each of `from` and `to`, the selected pointer carries the decision.

| Pointer type | Meaning | If it fails |
| --- | --- | --- |
| `draw.node` | Use this exact current handle, including an earlier result. | Reject a stale or missing ID. |
| `vm.value` | Look up an existing node using this current, syntax-backed hint. | Ask on no match, a tie or a non-node. |
| `vm.new-end` | Create a node bearing the exact selected current title. | Reject a stale, forged, missing or duplicate title. |

The last option is a new typed input carrying one `name` reference to its
original `vm.value`. The policy sees the same option for each eligible
literal before any decision. A selected existing reference can never turn
into a creation. The tool receives no transcript, training metadata or
planned labels. It reads the selected handles, the actual board and the
current reader's coordinates. A pronoun or a description can still be a
bad **explicit** choice by the model. Do not hide that failure with a list
of words or infer consent from the absence of a match.

Both existing ends resolve on the unmodified board. An unresolved lookup,
pending question or rejected step in the current transaction blocks
creation. The conservative guard may lose an unrelated valid creation.
Measure that loss. Two new ends are allocated in their first exact mention
order. The model's `from` and `to` still determine direction. Overlapping
first spans are refused. Existing handles retain identity across the call.

The prototype uses immutable scene transitions, publishes one result and
one final revision wire, and checks changed views and the declared effect.
The revision number advances once per created object, as in the old
program. A failed relation returns no draft, new handles or partial link.
The receipt records both original pointers, source spans, lookup evidence,
resolved IDs, created IDs, direction, edge and revision. A failure exposes
its reason and preserves any unresolved lookup. This is the typed editor
core. The enclosing VM still owns permission, preview, SVG validation,
commit, presentation and undo. The host enables the experiment only via
the explicit `runtime.mjs` installation and the corresponding menu.

## What the current calls actually allow

The [raw opening census](../../../tests/lineage/simulation/relation107/traces.json)
is a read-only comparison on the 14 previously seen first messages of
`stories35`. All start blank and need 55 nodes and 44 arrows. The four
panels share the same case digest. The report pins weights and raw call
archives separately. It counts exact directed pairs in the resulting
scenes. It never infers an arrow from a lookup.

| Recorded policy | Complete arrow proposals | Correct arrows | Extra arrows | Correct node titles | Extra nodes |
| --- | ---: | ---: | ---: | ---: | ---: |
| wireVSS blend86, published settings | 13 | 4 | 5 | 16 | 6 |
| toolVSS, staged99-default | 0 | 0 | 0 | 0 | 0 |
| wireVSS pairs96, joint105 | 11 | 2 | 7 | 14 | 7 |
| wireVSS targets94, joint105 | 14 | 6 | 6 | 18 | 6 |

For blend86, two complete calls were skipped and one additional attempt
was missing an argument. Nine committed. Each of those nine follows two
explicit node creations and their successful lookups. Combining the calls
without changing their stated intent would preserve the five wrong arrows
along with the four correct ones. The old mask admits no `vm.new-end`.

Even an oracle assigning the best two ends to each existing complete
proposal could cover at most 13 of the 44 relations. Four openings had no
complete arrow proposal. All 55 labels were reachable somewhere as name
arguments. The split offered both labels together for 11 to 12 possible
pairings with the proposed slots. These bounds use maximum matching over
the archived candidate parts in `creation101`. The upper bound ignores
correlations between uncertain splits. It is an availability check only.
No prior unanswered lookup authorizes any additional node.

## Training coverage

[Plan census](../../../tests/lineage/simulation/relation107/plans.json)
counts structure before new execution. A relation may absorb its own
consecutive unstyled creations and the unique lookup dependencies of that
same arrow. A grouped introduction stays separate. A property assignment
prevents moving the node it edits. All other operations keep their order.

| Source | Rows | Relations | Rows with a new end | Foldable nodes | Foldable lookups | Steps before → proposed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original plans | 10,000 | 17,996 | 1,446 | 3,532 | 21,850 | 63,192 → 37,810 |
| Admitted whole training rows | 7,412 | 13,146 | 1,081 | 2,583 | 16,020 | 46,360 → 27,757 |
| Admitted whole, blank | 732 | 2,068 | 346 | 1,104 | 0 | 5,861 → 4,757 |
| Admitted separate steps | 12,119 | 10,698 | 1,775 | 2,202 | 18,633 | 48,703 → 27,868 |

Steps include STOP. The last row reuses messages from the whole campaign.
Do not add these populations together as independent authorships. There
are 515 proposed new/new pairs among whole training rows. Of the 6,827
node calls, 3,397 precede the relationships in their own introduction
and 847 must precede a style change. The largest apparent saving is
removing existing lookups. Blank starts have no such lookups, and only
183 of the 732 blank rows reduce to relations alone.

## What the native audit established

The [whole-message audit](../../../tests/lineage/simulation/relation107/whole-b.json)
compared every intermediate effect with the original teacher's scene and
focus. It admitted 7,409 of 7,412 whole rows for the proposed treatment.
In three cases the first source mention of two new ends reversed their
creation order relative to the original calls. This would change object
IDs and placement. The training harness retains the **complete original
program** in these three rows. It uses the audit receipt, never a
runtime exception. The [separate-step audit](../../../tests/lineage/simulation/relation107/pieces-b.json)
matched all 12,119 turns. Each of those turns still needs the committed
reply history rebuilt before training.

The first whole pilot compared unsorted scene serialization with the
editor's persisted field order. After using the editor's own state round
trip, both full audits stopped on different literal addresses in the
accepted source and the pre-author plans. The original teacher had used
equivalent live spellings for two whole rows and three steps. The rerun
checks those exact recorded pointers, original receipts and unique
objects. The [jobs and retained failure logs](../../../tests/lineage/simulation/relation107/audit-jobs.json)
remain part of the evidence.

| Admitted labels | Original decisions | New decisions | New-end choices | Existing-name choices |
| --- | ---: | ---: | ---: | ---: |
| Whole | 46,360 | 27,765 | 2,575 | 16,020 |
| Separate steps | 48,703 | 27,868 | 2,202 | 18,633 |

These are supervised target counts including STOP. Their sum is 55,633
decisions over the original 19,531 rows, including the 1,481 no-edit
controls. The most frequent shortening remains a pair of existing-name
lookups. A reduction in teacher calls gives no estimate of model quality.

The full teacher subsequently committed all 19,531 turns. Its reply changed
in 5,153 whole rows and 10,637 individual steps. There were 8,532 later
steps carrying the preceding exchanges. The original three whole programs
retained by the census were preserved. These counts come from the ten
per-shard `proof.json` files listed below.

## Training contract

The direct comparison is `paths100` against `relation107`. Both use the
same order74 parent and the 122 pairs96 sources plus the same ten graph
shards. Source order, episodes, original family folds, exclusions, masks
and previous per-row weighting are held fixed. Length buckets use the
original physical lengths, including for the ten replacement packs.
The experiment changes both input alternatives and the target programs.
Additional ablations below describe ways to separate those effects.

- `menu.mjs` reconstructs the prior catalog, verifies the base domain
  and appends only the new class and the two current-reference slots.
  The portable loader needs `runtime.mjs`, `relation.mjs` and the
  authenticated [menu](../../../tests/lineage/simulation/relation107/menu.json).
  It receives no plans, archived labels or filesystem imports.
- `replay.mjs` uses the preserved visitor syntax and original typed calls.
  It passes the shortened labels through the full unweighted editor,
  checking every target address, physical source, STOP, committed result,
  scene digest, focus and transaction count. For each subsequent turn it
  carries the actual earlier scene, reply and reply syntax. A new mismatch
  aborts the run. Automatic fallback is forbidden.
- `pack.py` verifies the new ledger against the old file line by line.
  It encodes the real prior commitments again through `fit31` and checks
  the packed vocabulary, source spans, linked roles, standalone literals,
  output references, full target matrices and histories.
- `symbols.mjs` sees only stored SOP readings and their source order.
  `overlay.py` authenticates each old source, projects all eligible options
  and binds them to the old physical value and source link. `patch.py`
  inserts the aliases immediately before the first decision. Every
  later reference shifts with its producer. The reverse check restores
  every prefix, graph edge, mask, STOP, original vector and gold pointer.
- `adapter.py` carries the old embedding and heads forward and adds a
  zero-initialized direction pair for the new `vm.new-end.name` role.
  The old calibration archive lacks fresh alternatives. Report that
  limitation separately from end-to-end visitor results.

The [pairs96 overlay](../../../tests/lineage/simulation/relation107/overlay.json)
includes all 223,984 original rows. The 169,283 ordered rows have
7,305,732 current values and 7,225,779 eligible aliases. The other
54,701 rows have no authenticated ordered projection and keep their
old physical inputs. They still train with their original labels.

The [native parity check](../../../tests/lineage/simulation/relation107/parity.json)
covers all 1,375 rows in the train-only source `contrasts96-0`. It
recreates each original input hash and compares the original and extended
editors' observations, final scenes, focus and responses. It also compares
the new native training codec to the projected archive, including public
symbols, every feature, vector, link, type, world length and decision.
This source covers 53,913 aliases, 208,728 positions and 3,687 decisions.
The rest of the inherited packs have reversible array checks only.

The [parent batch census](../../../tests/lineage/simulation/relation107/memory-base.json)
reproduced all three original epoch hashes. Before adding the ten graph
packs, maximum sequence length rose from 1,147 to 1,571 under the 4,096
position ceiling. The p99 rose from 372 to 485. Resident vector and
padded term tables grow from 15.445 to 16.944 GiB. Peak padded positions
per batch grow from 183,774 to 252,900. Counting attention cells describes
the work implied by these shapes. The calculation cannot predict CUDA
peak allocation or wall time.

## How to compare

1. Recompile the shared SOP type and effect profile before integration.
   Widen only the two existing endpoint domains, retain their current-only
   mask and the previous action indices. Add the new `name` edge role to
   both policy encoders and the exported weights. Verify the contract and
   input parity in the actual browser build. The local fixture uses the
   isolated editor contract, not a joint release.
2. Project alternatives for every current ordered input, including negative
   controls, before seeing labels. Preserve old program addresses by
   remapping shifted references and targets. Count missing ordered inputs,
   overflows and all unrepresented classes on the full active schedule.
   Retain older rows and weights with any legacy input difference explicit.
3. Keep the original family split and public exclusions. Start with intact
   messages. For each candidate, run the real full transaction, compare
   original ordered object IDs, views, properties, revision, focus, layout,
   anchors and final scene. Require correct undo and redo. Save the actual
   new receipt and response, then read that response through soplang-nlu.
   A changed earlier reply invalidates reuse of the old history. Rebuild
   later prefixes and verify them before admitting separate steps.
   Keep failures with the original supervised program and its provenance.
4. Use the same cumulative parent, rows, weights, seed and held controls
   for each comparison. Measure the old contract first. Then enable the
   expanded menu with unchanged labels. Next fold only existing lookups.
   Finally fold explicitly marked new ends too. This separates additional
   candidates, shorter lookup chains and actual joint creation. Keep
   splitting and the five existing parameter rules fixed in evaluation.
5. Report per-message exact drawings, requested and missing directed pairs,
   wrong ends, reversals, false creations, unsolicited arrows, incorrect
   merges, unresolved references, questions, and no-edit controls separately.
   Count proposed, rejected, skipped and committed actions. Record the
   chosen endpoint type and ID before corrections and the resulting state.
   Compare blank starts, partially populated boards, all-existing links and
   remarks. Continue each story from that policy's own committed scene.
   Report time and input size. Reserve independent scoring for the reviewer.

**What could flatter this result.** The typed plans contain explicit names,
successful old lookups and known directions. The model has yet to choose
the new form. Fewer actions may mean more competing input pointers. The
seen openings use familiar drawing patterns, and an exact final pair can
hide a wrong intermediate choice. A policy score must come from fresh
inference and its own resulting scenes.

## Reproduce

Run from the wireVM-webmeet root through the worker. The census commands
write JSON to stdout. Use a fresh destination for each retained report.

```sh
D=tools/simulation/relation107
node --test "$D/relation.test.mjs"
node "$D/traces.mjs"
node "$D/plans.mjs"
node "$D/audit.mjs" whole
node "$D/audit.mjs" pieces
```

An optional positive row limit after `whole` or `pieces` selects a pilot.
The audit consumes only archived train-family syntax, independent of the
visible cases used in `traces.mjs`. It verifies the original plan digest,
training ledger and admitted source files, then reconstructs every
intermediate target scene by typed editor operations. It stops an input
at the first failed relation. The reader and prior history are held fixed.
The budget uses the original unshortened prefixes plus all alias wires,
reserving finalization. Conditional scene equality does not certify the
new reply, the history it would produce, or a training-ready transaction.

## Reproduce the supervised arm

Use the worker for every command. Run the native replay and packing in a
checkout with the explicit VM, exchange and encoder hooks installed.
The overlay and schedule require access to the original frozen runs.
The historical census and its two `-b.json` outputs are required inputs.

```sh
D=tools/simulation/relation107
P=~/nlp-venv/bin/python
R=runs/relation107
export OPENBLAS_NUM_THREADS=1
node "$D/menu.mjs" --check
node --test "$D/runtime.test.mjs"
"$P" -B "$D/overlay.py" smoke "$R/smoke-a"
"$P" -B "$D/overlay.py" build "$R/pairs96"
"$P" -B "$D/overlay.py" check "$R/pairs96" --vectors
"$P" -B "$D/test_adapter.py"
"$P" -B "$D/parity.py" contrasts96-0
"$P" -B "$D/memory.py" --base
node "$D/replay.mjs" whole 0 probe-a 30
node "$D/replay.mjs" pieces 0 probe-a 30
"$P" -B "$D/pack.py" probe probe-a --tag a
node "$D/replay.mjs" whole all
node "$D/replay.mjs" pieces all
"$P" -B "$D/pack.py" groups
"$P" -B "$D/pack.py" check
"$P" -B "$D/schedule.py"
"$P" -B "$D/memory.py"
"$P" -B tools/simulation/coverage110/typed.py relation107
```

For a fresh smoke trial, choose a fresh directory and probe tag. A probe
limit counts complete situations. Full replay also accepts a shard index
from 0 to 4 in place of `all`. Packing accepts an optional first index and
stride over whole-0, pieces-0, whole-1, pieces-1 and so on. The final
schedule restores the original order of source packs.

Outputs remain under `runs/relation107/replay/<lane>-<index>/` with the
actual `scene.jsonl`, original and new evidence in `ledger.jsonl.gz` and
hashed `proof.json`. The ten physical packs use separate directories
`runs/mass38/relation107-<lane>-<index>/`. The published lineage files
identify the raw results. None of these files is an inference source.
