# What the policy sees after a drawing lookup

A missing title can still be selected as the name of a new node. In all
three training schedules the policy has **zero examples of doing so after
an unsuccessful lookup**. It has no published rejection examples either.

## Training evidence

[Raw census by pack](../../../tests/lineage/simulation/consistency155/training-a.json)
from CPU worker `gpu-1d819d5e5bba` covers the actual packed physical training
rows once per schedule. Schedules are cumulative. These are teacher actions
and counts of occurrences, independent of repeated epochs or loss weights.

| Schedule | Rows | Found | Missing | Ambiguous | Host rejection | Published title matches chosen value | Arrow endpoints from this part |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| blend86 | 217,041 | 340,586 | 3,826 | 6,882 | 0 | 22,828 | 6,904 / 106,884 |
| paths100 | 243,515 | 379,995 | 3,826 | 6,882 | 0 | 35,825 | 19,939 / 157,438 |
| sketch127 | 250,246 | 379,995 | 3,826 | 6,882 | 0 | 62,291 | 61,447 / 198,946 |

In all three schedules 3,745 missing results led to a question and 81 to
STOP. Of the ambiguous results, 6,874 led to a question and eight to STOP.
Only ten unresolved lookups followed a new node publication. All 34,653
lookups added by the paths100 whole and piece packs succeeded. All 41,508
endpoint arguments in the sketch127 addition used newly published handles.

Training checks address availability before the decision, slot domain,
and identity with the actual typed argument in the call. Title equality uses
a full seed and bucket. No node, lookup or arrow operand failed these checks.
The original 477 operation masks still allow argument gradients. No masked
operation was used as proof of the next action after a lookup.

## Visible development evidence

The second worker `gpu-f51003dfebee` read the existing wireVSS paths100
joint93 archives. The weights digest is
`32f9f36eaaa8ffaf6dcc1888560261f54a22dced18552aa6a6ed3c1babdfd7c7`.
The development prompts and earlier results were visible. No grade file,
new reading or prediction was needed. Inputs supply the initial board.
The audit reconstructs live nodes at each operation and checks the final
IDs against the committed board.

| Observable event | [sketch139](../../../tests/lineage/simulation/consistency155/sketch139-paths100-a.json) | [networks115](../../../tests/lineage/simulation/consistency155/networks115-paths100-a.json) |
| --- | ---: | ---: |
| Assignments with steps / all | 2,155 / 2,215 | 2,270 / 2,307 |
| Input unavailable, reading error, runtime error | 48, 11, 1 | 27, 10, 0 |
| Parts with a complete trace of calls or attempted decisions | 4,302 | 3,909 |
| Missing or ambiguous results | 1,273 + 58 | 702 + 22 |
| Any later node publication in this part | 4 | 0 |
| Later creation attempt with the unresolved query pointer | 0 | 0 |
| Immediate repeat after a failed call | 699 / 721 | 558 / 594 |
| Same endpoint twice, excluding retries | 523 | 399 |
| Of those, only one live node | 102 | 9 |
| Of those, at least two live nodes | 421 | 390 |
| Calls using two live endpoint addresses, including repeats | 2,897 / 2,897 | 3,417 / 3,417 |

Each part has its own encoder and STOP. A later part cannot rescue the
same-part count. The suffix `.2` in node-count keys means two or more.
`sameEndpoint` includes attempts interrupted on immediate reselection.
Such a repeat is a real model choice. The host skips it without a fresh
execution. Interrupted, failed and incomplete endings receive no STOP credit.
The 16 incomplete decisions in sketch139 are tracked separately from the
1,420 rejection or retry receipts attached to complete calls.

## What the representation can express

The same input4 mask permits class 15 for both `draw-find.query` and
`draw-node.name`. A successful creation exposes the new `draw.node` for
the next operation. A missing lookup publishes a typed status and preserves
the argument reference on the original call. The executor supplies no new
editable object for the failed search. Its original query remains available.

A rejected action is rolled back. The host publishes `host.rejection` with
operation, issue and argument strings. None of the 1,420 and 1,152 such
complete-call receipts, respectively, has typed operand edges. The main
encoder still distinguishes the strings. Synthetic tests show that the
experimental position133 and edges143 projections in the pending complete152
architecture cannot distinguish rejected operand choices in this example.
The two projections also coincide between missing and ambiguous for a shared
query. Only edges143 distinguishes a successful node lookup in this probe.
These are additional features, outside both historical paths100 panels.

## Limits and next check

These counts cannot establish that every unresolved lookup should become a
creation. On a board with one node a valid arrow needs another node first.
On most duplicate attempts at least two handles already existed. A separate
test can compare the same real missing lookup in front of a requested
creation and an acknowledgement of the same proposed name. Keep the physical
choice marker and actual returned wires. Supervise the intended continuation
and STOP only. In the base trainer the operation mask alone still trains
the argument pointers.

## Reproduce

Run the two scripts as registered CPU jobs in wireVM-webmeet. Each output
path must be fresh. The controls use only synthetic typed rows.

```sh
D=tools/simulation/consistency155
O=runs/consistency155/new
"$HOME/nlp-venv/bin/python" -B "$D/training.py" "$O/training-a.json"
python3 -B "$D/runtime.py" sketch139 paths100 "$O/sketch139-paths100-a.json"
python3 -B "$D/runtime.py" networks115 paths100-joint93-base145 "$O/networks115-paths100-a.json"
python3 -B "$D/test_prefix.py"
node --test "$D/representation.test.mjs"
```
