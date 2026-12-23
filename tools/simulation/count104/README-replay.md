# From count104 plans to training rows

Each plan describes a single first turn. A subscription writer
supplies the wording. The archived typed plan supplies teacher labels.
Replay checks whether those labels remain executable after soplang-nlu
reads the authored wording. It does not measure a policy's accuracy.

## What counts as a complete replay

`submitted.mjs` binds the plan, assigned global and local packet numbers,
request, actual writer, claim, and original receipt. A receipt covers 100
planned IDs. A reversible format repair retains the original wording and
records the edits. Missing receipts are skipped until available. A received
packet with no usable entries still gets 100 failed records. Collection
requires all 30 packets.

`transaction.mjs` checks ordered, preassigned surfaces against source order
from the reader. The teacher can choose only a real input handle. It uses
the existing literal of an exact label for a name. For a count, it requires
one matching quantity, the planned spelling and a unique source span with
the corresponding nominal. A digit inside a compound title can be offered
by the reader but cannot stand in for a missing count span. Repeated
equivalent cardinal choices remain unresolved. Observations use the planned
typed acknowledgement and must retain the board.

The teacher checks the chosen handle and type against the physical address
at each decision. The executor must reproduce the complete frozen witness,
object handles, revisions, focus and final STOP. Count receipts must prove
the exact selected pointer. The committed reply, its SOP reading and the
exchange digest are retained. Replay stores two separate checks.

* `verified.whole` requires every intended goal, its binding and the matching
  result, including the reply. A remark also needs the planned board label.
* `verified.mentions` checks all planned mentions in order, including
  distracting numbers. It is reported independently.

Whole replay is the training admission criterion. Neither check proves
that every nuance in the authored wording matches the plan. The replay
never classifies the writer's prose by hand.

## Run through the worker

Start in the wireVM-webmeet root with the quantity-enabled VM and joint
encoder present. Status and the array check use only existing files.
The JS test uses fixed planning fixtures. Replay needs the pinned reader.
The packer sets `WEBMEET_QUANTITY_INPUT=1` for the joint input4 encoder.

```sh
D=tools/simulation/count104
export PYTHONPATH=tools/simulation OPENBLAS_NUM_THREADS=1
PY="$HOME/nlp-venv/bin/python"
node "$D/submitted.mjs" --status
node "$D/submitted.mjs" --ready
node --test "$D/transaction.test.mjs"
"$PY" -B "$D/arrays_test.py"
```

Use a new, isolated name for each preflight. The example selects global
packet zero. Confirm receipt availability before starting.

```sh
node "$D/replay.mjs" 0 1 1 probe-a
"$PY" -B "$D/pack.py" probe 0 --replay probe-a --tag first
```

The two outputs stay in `runs/count104/probe-a/` and
`runs/count104/pack-0-first/`. A later probe uses a different directory
and tag. Production replay takes a first global index, stride and exclusive
end. Keep all runtime sources unchanged across packets. A repeat call
verifies existing raw and compressed hashes before skipping a packet.

```sh
node "$D/replay.mjs" 0 1 30
"$PY" -B "$D/pack.py" collect
"$PY" -B "$D/pack.py" groups
"$PY" -B "$D/pack.py" check
"$PY" -B "$D/schedule.py"
```

Parallel alternatives are three independent replay workers with arguments
`0 3 30`, `1 3 30`, `2 3 30`, and three groups workers with arguments
`groups 0 3`, `groups 1 3`, `groups 2 3`. Wait for all preceding outputs
before collecting or checking. Verify existing selections with
`"$PY" -B "$D/pack.py" check --verify`.

## Audit trail

* `sop-llm-dataset/datasets/common/simulation/batches/count104/replay/`
  contains every outcome and failure in original plan order, with one
  packet header per 100 records.
* `runs/count104/ledger.jsonl.gz` and `overlap.json` preserve the decision
  for every planned ID and any public-case collisions. The family fold was
  fixed before writing. A public overlap quarantines the whole family.
  Internal repeated wording and related topics inherited from pairs96 are
  counted. Treat the development fold as seen work, never as a sealed set.
* `runs/count104-{0,1,2}/scene.jsonl` and the corresponding
  `runs/mass38/count104-{0,1,2}/` contain only admitted training families.
  The pack audit compares all teacher addresses and steps, including STOP,
  to the actual linked arrays. It checks every numerical alternative,
  nominal, slot, value, edge, feature and vector against the separate
  quantity100 codec. Each shard has its own proof.
* `tests/lineage/simulation/count104/{collection,packs,schedule}.json`
  records attempted and admitted rows, errors, split, writers, operations,
  bindings, multiple options, implementation hashes and physical sources.
  The schedule retains the pairs96 rows, masks and source order. Its
  `quantity` key pins the menu, inherited overlay and new selection by
  digest. The quantity adapter extends the old packs in memory and loads
  new packs directly.

## Reading the counters

In `collection.json`, `counts.train`, `counts.development`,
`counts.quarantine` when present, and `counts.all` count **messages**.
`byType` gives the same measures by intended action, by action plus
number format and board condition, and by writer. For instance,
`byType["train/name/word/empty"]` isolates training-family requests for
a spelled-out numeric label on a blank board.

* `projection` counts messages with a complete number inventory.
  `plannedMultiple` uses the design. `multipleNumbers` uses actual
  reader-projected cardinal options.
* `pairAvailable` counts messages with a single cardinal and a single
  literal matching the primary number. The comparison for this counter
  ignores case. Literal admission still requires the exact title.
* `wholeMultiple` and `wholePairs` restrict these counts to fully replayed
  messages. `options` and `wholeOptions` count **pointers**.
* `alternatives["train/whole/count"]` and its siblings break pointers down
  by planned role, digit or word, standalone span match and teacher choice.
  A role match uses the same value, spelling and format. `several` records
  multiple plan matches. An extra option such as a digit within a title may
  be `unassigned`. In a rejected message `selected` identifies a tentative
  teacher binding only. No such binding is packed.

The array regression uses the frozen five `mass38/contrasts96-*` training
packs and their original SOP source order. Their 944 rows with numerical
options contain 978 links, including 14 from compound titles. The check
accepted every original address and rejected all 944 transient copies with
one address shifted. These numbers describe the archived encoding only.
