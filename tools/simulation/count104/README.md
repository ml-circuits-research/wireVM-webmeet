# One label or a quantity

This stage defines drawing situations before any visitor messages exist. The
teacher proves that both a literal and a count can be selected for the same
number. It executes the planned choice and records its effect. A successful
witness says nothing about how often a reader or learned policy will make
that choice.

## Design

Each packet contains 40 requests for quantities, 40 for a node with a
numeric name, and 20 observations requiring only the existing typed
acknowledgement. For each principal numeral there is a matching contrast
with the opposite role. Half of each edit class also contains an independently
named node before or after the principal goal. In that case the quantity
counts only the additional unnamed group. Spaced and embedded digits in
names remain part of the requested title.

Each of the three writers gets a pass over 1 through 100, followed across
its packets by 300 extra principal values from 1 through 12 per edit class.
Both digits and the 100 positive English spellings come from the domain in
`quantity100`. The numerical facts are in the active language world. The
complete set includes an empty-board, single-goal request for each quantity
and each matching single name. All remarks have populated starting boards
so that separate observations cannot duplicate the same empty board and
acknowledgement. This creates a board-state correlation to report separately.
Every edit class also has many populated starts.

The roster follows `paths100`, including inherited family exclusions and the
hashes of earlier typed program archives. Themes come only from the archived
training themes of `connections86`. Design assigns each original family to
development when the first eight hex digits of its UTF-8 SHA-256 digest,
read as a number, have remainder zero modulo five. The other families train.
`split` identifies the source pool. The derived `fold` must be enforced
before training. A development fold here is internal and the earlier
training pools may have used its family. These are not sealed cases.

## Witness and replay boundary

The witness supplies a small typed nominal fixture constructed directly
from the assigned references. Each numeric alternative and each unchanged
literal must pass the quantity menu and argument-domain checks. An isolated
`createNodes` executes each chosen reference in order. It checks actual
handles, typed scene effects, revisions, changed views, inferred focus and
capacity. SVG checks run on the initial state and every resulting board.
Name-only plans also run through the original VM. Remarks run through the
acknowledgement VM and must leave the scene, selection and undo history
unchanged. A STOP target ends each plan.

The plan stores `scene`, `focus`, ordered `goals` and one `trail` entry.
`trail[0].proof` includes projected fixture targets, the typed alternatives,
step effects and anonymous fixture hashes. These pointers are valid only for
that constructed fixture. Actual replay must start from the original world,
read the authored message through soplang-nlu, bind the exact literal for
every name and a unique current numeric pointer for the count, then check
the resulting scene and focus using the real VM. Keep missing, duplicated,
out-of-order and unreachable readings visible in the replay ledger. No
role, field, expected outcome, author instruction or fixture pointer belongs
in the policy input.

`context.mentions` records intended order, exact surfaces, role and goal.
`context.numbers` marks the stand-alone cardinal options supplied in those
fixtures. A selected count is distinguished from a numeric name, a digit in
a second title, an existing label, an unrelated number and an observation.
`embeddedDigits` records title fragments carrying digits without a separate
count slot. The author can introduce other visual or syntactic groupings.
Recheck actual options during replay.

## Offline commands

Run from the repository root through the worker. The first two commands
use no writer and the preview stays under `runs`.

```sh
D=tools/simulation/count104
node --test "$D/design.test.mjs"
node "$D/plans.mjs" runs/count104/preview --preview
node "$D/plans.mjs" ../sop-llm-dataset/datasets/common/simulation/batches/count104
node "$D/assign.mjs"
```

The full run writes the plans, accepted choices, failed attempts, source
roster, family counts and packet counts under the training batch. Exhaustion
preserves the partial run and traceback under `runs/count104-failed-*`.
The manifest binds the raw files, code and referenced schemas. Assignment
verifies the manifest again before writing 30 numbered packets to
`backward31/subscription/{opus,sonnet,haiku}count104`. Each writer receives
10 packets of 100. The global packet modulo three chooses the writer and
integer division by three gives the local part. Inputs, ordering and every
unique plan ID are hashed. No dispatch, reader, model inference, visitor
wording, training run or grade occurs in these scripts.
