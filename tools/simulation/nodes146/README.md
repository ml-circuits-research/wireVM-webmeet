# Supervision for naming nodes on an empty drawing

This CPU audit measures the information available in the cumulative **sketch127
training schedule**. It does not run a reader, a policy or an editor. It compares
the already recorded causal calls, physical execution wires, SOP coordinates
and a separately prepared public-feature cache. No visitor wording, development
example or sealed material contributes. A measurable training label says
nothing about model accuracy on a fresh message.

## Findings on the registered training run

The collector's manifest SHA-256 is
`328824e83ae3b1d7bcd53f14a0b3a8479f899f4d1fcefc4682c936976e4ac5a4`.
All 62,291 draw-node calls match a new object, its actual committed name
and one legal, unambiguous current address. The only lost creation targets
are 5,833 in legacy rows missing source order. They remain in the original
training packs. Of 250,246 physical rows, 195,545 carry SOP coordinates.

| Disjoint physical source | Rows | Accepted creations | With current interval | With current interval on a blank initial board |
|---|---:|---:|---:|---:|
| Inherited | 223,984 | 22,955 | 17,122 | 3,918 |
| paths100 whole | 7,412 | 6,827 | 6,827 | 2,692 |
| paths100 pieces | 12,119 | 6,043 | 6,043 | 1,857 |
| Additional sketch127 | 6,731 | 26,466 | 26,466 | 26,466 |
| Total | 250,246 | 62,291 | 56,458 | 34,933 |

Among all 27,191 rows with located new names the learner sees 1,235,661
legal current candidates. Of 1,179,203 extra candidates, 40,493 appear in
another argument. Every one of the 56,458 selected titles has a new
address with no observed earlier use in that execution. Later confirmed
arrows use 38,030 of these handles. In the additional sketches every new
handle is used by an arrow. This is a strong training association and a
potential bias against unconnected nodes.

The additional sketches alone offer 416,805 current candidates. Of 26,466
selected names, 11,360 recur at several positions, 17,123 share their first
start with an extra candidate, 21,297 share their first end, and none share
their entire first interval. First mentions increase for every creation in
6,506 of 6,731 sketches. Physical addresses increase in just 1,044. Even
allowing all occurrences, 183 of these openings admit no increasing
nonoverlapping sequence covering the ordered targets. Picking a position
by rule would mislabel real training programs.

The auxiliary loss has 151,627 positive prefix and name pairs over 85,347
decisions with remaining names. Only 63,606 of those decisions have
conservative negative supervision too. Among all 630,698 safe decisions
there are 124,601 positive cells and 30,471,095 negative cells. A flat
per-cell mean would give excessive mass to nulls. In the sketches alone
27,660 prefixes have a positive and 27,984 have no remaining creation,
including follow-up edges and STOP.

**Blank-board confound.** Of 29,450 empty-board rows, 11,780 contain a
draw-node. There are 9,933 safe positive initial rows and zero safe
no-creation initial rows under the explicit diagram-result requirement.
All 103,771 safe initial no-creation rows already have nodes on the board.
Other empty-board examples do exist. Non-drawing replies, questions and
other publishers do not establish this particular mask. The counts justify
testing membership and ordering inside the learned policy. They cannot
justify predicting intent from board occupancy. A separate measurement of
false creations on empty-board remarks remains necessary.

## Reproduce

Run from `wireVM-webmeet`. Use the CPU queue through pworker. Supply the six
distinct worker numbers 0–5 for `I`, followed by one collector. The input cache
is `/dev/shm/webmeet-edges143/a`, generated exclusively from these registered
packs with [prepare.py](../edges143/prepare.py). An alternate reconstruction of
that cache can be selected by repeating `--features TAG` on every command.
Keep the same input hashes. A new experiment needs a fresh output tag.

```sh
PYTHONPATH=tools/simulation python -Bu tools/simulation/nodes146/audit.py a I 6
PYTHONPATH=tools/simulation python -Bu tools/simulation/nodes146/audit.py a collect 6
python -B -m unittest discover -s tools/simulation/nodes146 -p 'test*.py'
```

The signed schedule is `tests/lineage/simulation/sketch127/schedule.json`
with SHA-256 `c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57`.
All 137 entries, in original order, must equal the registered paths100
schedule plus sketch127 additions. [Inventory](../bindings141/audit.py)
checks the [spans132](../spans132) inputs and original menu. Physical trace,
header, packed wires, loss weights, numeric coordinates, feature code, feature
arrays and output digests are recorded under `runs/nodes146/a/manifest.json`.
Every pack has a `nodes.npz` and a numeric `proof.jsonl.gz`. The proof
contains rows with any node attempt or other node publisher. All physical
rows, decisions, zero weights and masks remain in the arrays. Existing files
can only be reused with byte-identical content. The collector reopens every
pack, checks hashes and independently reconstructs suffixes from the initial
targets and original teacher markers.

## What is counted

1. A physical attempt is an actual `tool.draw-node` target in the original
   gold table. It is accepted only if the execution starts with that precise
   typed call and hints, one new node handle has a fresh ID, the matching
   changed result and revision point to this call and object, and its committed
   view and node agree on the name. A different publisher is counted separately.
2. A name is exact when that committed title also equals the teacher's single
   legal current `vm.value` argument by both the 32-bit atom and the separate
   bucket. Aliases, active names already on the board, absent current-turn
   syntax support and disagreements stay visible. A later lookup cannot prove
   an earlier creation. Existing names follow committed views and removals.
3. A scorable target additionally has a recorded current interval, positive
   weight, an active decision and an unmasked operation. A repeated title can
   have many intervals at one address. Every ordered interval is preserved.
   No single occurrence is assumed to express the creation. Width counts SOP
   entries, so a quoted multiword label can occupy a single entry.
4. Source geometry is measured on rows where every draw-node is scorable and
   no other tool publishes a node. Extra alternatives include shorter, longer,
   crossing and equal-start intervals from every occurrence of an unselected
   current address. A candidate used by another argument is still extra for
   creation. Directed reuse requires a later committed arrow with the two
   selected handles in the specified order. It does not require guessing the
   intended mention. Counts by ordinal include all attempts at that position.
5. A blank opening requires exactly one original drawing revision and no
   nodes, edges, groups or bars. A missing revision is unknown. This is the
   recorded state available at the first marker, including pieces of a larger
   plan. Counts are physical observations. Whole messages, projected pieces
   and inherited sources overlap in intent and cannot be interpreted as
   independent conversations.

## Reading one decision

All offsets are zero based. The public prefix is included in physical
addresses. The CSR arrays use the same `step_ptr` and local address order as
[edges143](../edges143). Every physical address, occurrence triple
`(index,start,end)` and decision width must agree with that cache.
No label column is a model input.

```python
start, end = labels['steps'][row:row+2]
assert start <= d < end
lo, hi = labels['offsets'][d:d+2]
names = labels['cells'][lo:hi]          # Local address indices in creation order
created = labels['drawn'][lo:hi]        # Absolute gold decision indices in this pack
assert (created >= d).all()
assert (features['addr'][features['addr_ptr'][row]+names] == labels['addresses'][lo:hi]).all()
allow_negatives = bool(labels['safe_negative'][d])
```

`initial_ptr` slices `initial` triples of physical address, local index and
decision for the whole row. A target remains positive through its own decision.
`next_local` is the first remaining draw-node target, or −1 for none or an
unresolved earlier publisher. It says nothing about whether the next tool
should be draw-node. The first, intermediate and STOP positions all remain
visible. `unknown` counts unresolved remaining attempts and `other` counts
remaining node handles published outside draw-node.

The small [training-only loader](targets.py) takes the digest already checked
by the feature loader and a pinned label manifest. Keep this file and its hash
in the training lineage of any future fit. The audit does not require a
particular trainer or modify one.

```python
from nodes146 import targets

packs = targets.index('328824e83ae3b1d7bcd53f14a0b3a8479f899f4d1fcefc4682c936976e4ac5a4')
lab = targets.load(key, packs[key], features, batch.gold, feature_record['cache'])
y = targets.select(lab, which)
```

`which` is a vector of pack decision indices in exactly the order of the
current minibatch, including repeated indices. A batch position `i` has
`n[i]` current addresses at flattened offset `start[i]`. Sparse `cells`
are **flattened batch** indices, `owner` indexes batch positions, and
`num[i]` counts distinct supervised positives. `next_local` stays local.
`active` requires both original masks and a nonempty candidate set. `safe`
permits negatives. `null` requires both safe and zero remaining positives.
When neither `safe` nor a positive is present, skip this auxiliary loss.
Row weights still come from the existing training schedule.

## Loss construction and limits

A learned auxiliary head can share the existing one-policy address
representations. It needs one score per current address and a no-creation
score. A timestep's target is whether a title will still be created in
this recorded transaction. The auxiliary score may inform the learned policy.
The selected policy still has to choose the operation, name, objects, order
and stop. Never supply future labels, proof, masks, target counts, expected
objects, training calls or outcomes as features, inference rules or filters.

* Honor the original row mass plus `active` and `opmask`. At a supervised
  prefix give each distinct remaining positive address one vote, irrespective
  of its occurrence count. When the trace is partial, a positive-only loss
  such as softplus of the negative score keeps unknown addresses unconstrained.
  A full softmax over candidates would silently create false negatives here.
* Negative labels require `safe_negative`. This requires a known board,
  nonempty complete current candidate list, at least one actual confirmed
  transaction, linked successful outcomes, complete weights and masks,
  no ambiguity, rejected lookup, question, missing interval, unaccounted
  publisher or repeated target. The entire row is disqualified after any such
  uncertainty, even after the problematic step. `complete` covers the
  recorded program only. `safe_negative` additionally excludes known paths100
  pieces. Use the latter for any negative loss, including after the last
  creation. Disable negatives if the adapter removes a positive.
* On safe rows a no-creation target is valid precisely when the remaining set
  is empty. This is not a stop signal. An arrow or another edit can remain.
  Average by prefix and by row, preserving the original training weights,
  so long programs and large candidate pools do not dominate automatically.
  Train and evaluate first decisions separately from later conditional ones.

## What can flatter this measurement

The teacher supplies correct earlier choices. Creation order often follows
first mentions by construction, and several stored views can express the
same request. Exact in-pack IDs and matching hashes do not guarantee human
agreement, future model behavior, or immunity to collisions. Earlier
unrecorded intentions cannot be recovered from a closed execution. Public
constant names outside current SOP addresses remain legal, without an
occurrence target. Coverage and class counts are training evidence only.
