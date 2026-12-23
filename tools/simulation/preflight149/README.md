# Browser and training inputs for drawings

[Protocol](PROTOCOL.md) · [Signed selection](../../../tests/lineage/simulation/preflight149/sample.json) · [Comparison](../../../tests/lineage/simulation/preflight149/report.json) · [Restored rows](../../../tests/lineage/simulation/preflight149/legacy.json)

All 82 selected ordered training requests matched the released browser
projection on intact input. This covers the raw SOP, source order, scene,
committed history, address IDs, literal hashes and buckets, full linked
prefix, flags, token hashes and every ordered occurrence. Across 2,673
current literals there were 2,954 occurrences, including 281 additional
mentions. All five first-decision edges143 arrays matched byte for byte.
All four position133 arrays matched on its 69 selected rows. That cache
predates sketch127. Six requests depended on seven earlier real exchanges.
All seven reproduced their saved calls, reply syntax, scene and transcript.

| Training source | Eligible | Selected | Occurrences | Extra mentions | Split by boundary92 |
|---|---:|---:|---:|---:|---:|
| sketch127 | 6,731 | 13 | 580 | 64 | 2 |
| paths100 whole | 7,412 | 15 | 639 | 109 | 5 |
| paths100 pieces | 12,119 | 20 | 458 | 16 | 3 |
| connections86 | 3,241 | 14 | 489 | 46 | 2 |
| renames86 | 1,497 | 7 | 273 | 12 | 1 |
| contrasts96 | 6,943 | 13 | 515 | 34 | 0 |

There were 25 blank and 57 populated starts. Three rows had alternative
endpoint bindings. Their entire inputs were compared, with no inferred
choice for an ambiguous pair. The 105 unambiguous directed pairs comprise
59 source-first and 46 receiver-first mentions. The first circuit contained
both endpoints in 49/59 pairs with a repeated endpoint and 45/46 without
one. All 105 pairs were present together somewhere across the circuits.
On the 13 split requests 12 other offered literals vanished across all
parts and two more lost at least one mention. Only the first part sees
the exact live state in this projection diagnostic. Later parts hold
the incoming board fixed. No prior predicted edits are assumed.

## Earlier input packs

The additional controls include 14 of 6,088 eligible restore147 A rows
and 11 of 1,303 B rows. The source shard with no eligible history-free
drawing is visible in the selection. Three failed order recoveries lacked
complete alignment and two would change a literal. These five remain
separate. Among the 20 complete recoveries the old coordinates matched
the browser in only 2/20 rows and the linked prefix in 1/20. All 20
matched token hashes and flags. Reapplying the **old** address keys to
the new order reproduced all 20 historical coordinate records exactly.

The independent projection control kept the original SOP declarations.
For B it used restore147's lossless wire line formatting. All nine
complete B rows then matched the fresh SOP bytes, explaining their raw
serialization mismatch. The 11 complete A rows already matched. Each
control below changes only the features offered by the released VM.

| Projection on the same 20 readings | Values | Unmoved original addresses | Exact live prefixes |
|---|---:|---:|---:|
| Historical nominal projection | 257 | 257 | 2 |
| Linked values | 299 | 147 | 2 |
| With nominal subgroups | 313 | 126 | 2 |
| With ordered source values | 612 | 56 | 20 |

The final projection needs no new reading on these 20 rows. It retains
257/257 literal identities and intervals and both roles of 13/13 recorded
pairs. It adds 355 offers and moves 201 addresses. The older nominal
projection reproduces 19/20 archived prefixes. B row 5377 still differs
despite its matching value table. The full current projection reproduces
the live prefix there too.

For a larger experiment, construct a new derived pack from validated
original SOPs. Regenerate the complete input and replay existing typed
calls with their original argument handles, including later generated
objects, STOP and the original replies. Verify all board effects and
receipts. Recompute the linked addresses and both caches from that pack.
Changing the positions file alone would leave stale pointers. These rows
establish input feasibility only. They cannot prove every old plan still
executes or every other legacy reading is recoverable.

## Reproduction and limitations

The sample was frozen by train-row identity before reading. It deliberately
covers rare structures and is unsuitable as a frequency estimate. All rows
are seen training data. The active Pages module is the wireVSS comparison
release in nlu-demo at 079fc457. Its own portable soplang-nlu bundle
0ebcc5f7 and rVSS 23342f01 were used through the deployed loader under
Node. The published policy acdc4167 was initialized. No current action
was predicted or executed. The experiment checks input parity only, at
the first decision. Output correctness, subsequent decoder steps, actual
rendering and browser-engine differences remain unmeasured.

Run from wireVM-webmeet with the signed packs and both original in-memory
cache directories available. Use pworker for the reader and server jobs.

```sh
python3 -B tools/simulation/preflight149/sample.py a
python3 -B tools/simulation/preflight149/prepare_panel.py a
node tools/simulation/preflight149/live.mjs a
node tools/simulation/preflight149/grade.mjs a
node tools/simulation/preflight149/legacy.mjs a
node --test tools/simulation/preflight149/*.test.mjs
```

The [main ledger](../../../tests/lineage/simulation/preflight149/jobs.json)
records selection gpu-3714551ec73b, preparation gpu-d1380ddb3d4c,
browser reading gpu-8a4894635b1e and grading gpu-d559f1a6af41. The
[control ledger](../../../tests/lineage/simulation/preflight149/legacy.jobs.json)
retains gpu-821d501c9c94, which stopped on Node's unsupported local fetch
during portable parser initialization. Retry gpu-f8fb0a7192ae allowed
only the signed local schema archive and completed all 25 rows.

The compact archive is under tests/lineage/simulation/preflight149.
Its evidence.jsonl.gz contains the exact identifier sequence, order
memberships, flags, positions, per-literal handle hashes, binary lengths
and digests, and isolated projections. Rows and legacy comparisons use
the same rank. The request and SOP surfaces stay in the source packs.
Use archive.mjs a with the SHA-256 of legacy.json as its second argument
after writing the two job ledgers. The archive test needs only tracked
files and regenerates the occurrence bytes for each intact and split input.
