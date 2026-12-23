# Repeated names and arrow direction in paths100

An offline, post-hoc analysis of the developer-visible [networks115](../../../../nlu-demo/benchmarks/webmeet/scripts/context/networks115/README.md)
recordings. The same wireVSS weights made every choice. B uses the learned
boundary92 grouping, I keeps the request intact, and C uses the structural
components. The five parameter rules are identical. No policy or reader runs
here. This study keeps the original scoring, input and predictions intact.

[Full tables and pins](evidence/summary.json) · [Per-assignment evidence](evidence/rows.jsonl.gz) ·
[Original paired report](../../../tests/lineage/simulation/regions134/full/report.md)

## What changed

The panel contains 2,307 assignments. It includes 27 missing messages, ten
reading failures and 494 observed remarks. The tables below cover a subset
of the 1,776 observed drawing requests. Each requests at least two directed
arrows. “Existing” has all endpoints at the start. “New” starts blank or
contains an unrelated drawing. The summary also includes the single-arrow
and partially populated groups.

| Initial state | Observed / assigned turns | Requested arrows | B correct | I correct | C correct | B complete turns | I complete turns | C complete turns |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Existing | 368 / 374 | 1,206 | 728 | 471 | 949 | 105 | 69 | 128 |
| New | 379 / 387 | 1,231 | 355 | 181 | 397 | 8 | 3 | 36 |

A correct arrow is a new edge on the returned board with the requested
ordered pair of labels, regardless of object order. Each per-edge result
must match the original grader's `detail.arrow`. Complete turns use the
original `completeSemantic` flag. On new drawings, B lost 610 arrows to
absent endpoint names and C lost 735. Edge gains can coexist with new
mistakes. The full panel in regions134 shows more questions and fewer
complete turns under C than B.

### Where the names repeat

In the whole SOP reading, 1,200 of 1,206 existing-board edges have both
names present and a repeated mention of at least one. Use the exact
[spans132](../spans132/literals.mjs) intervals on the archived source order.
Each region contains one or more arrays of positions. Intervals may not
cross arrays, symbols or a marked boundary. I has no region hook and uses
the full reading. A local pair is **unique** if exactly one region contains
both names, each once in that region, with disjoint spans. Other regions
may contain a single endpoint. **Nonunique** covers repeated names within
one joint region or multiple joint regions. Separate and overlapping cases
remain distinct. These measurements describe visible occurrences. They
cannot prove the policy selected a particular mention.

| Paired directed goals from B to C | Goals | B hits | C hits | Gained | Lost |
|---|---:|---:|---:|---:|---:|
| Existing, nonunique to unique | 564 | 267 | 468 | 219 | 18 |
| Existing, unique in both | 484 | 427 | 431 | 9 | 5 |
| New, nonunique to unique | 279 | 60 | 62 | 38 | 36 |

The first stratum accounts for 201 of the net 221 extra directed hits.
In its 266 turns, the number of matching edges in that stratum rises in
154 turns and falls in 12. On 302 goals with destination mentioned first
in C, there were 135 gains and eight losses.

The opportunity to act also changed. Of the 219 gains, 177 came on turns
where C proposed more arrows. The controls below refer to the entire turn
and overlap one another. They keep only the nonunique-to-unique stratum.

| Control | Goals | Gained | Lost |
|---|---:|---:|---:|
| Existing, same number of new edges on board | 203 | 29 | 4 |
| Existing, same number of traced arrow proposals | 197 | 36 | 4 |
| Existing, same number excluding [repeated refusals](../../../../nlu-demo/benchmarks/webmeet/scripts/context/capacity117/trace.mjs) | 200 | 25 | 11 |
| New, same number of new edges on board | 121 | 6 | 6 |

### Where direction first diverges

On the existing-board multi-arrow turns, B issued 1,009 arrow proposals,
including 61 repeated refusals. Of these proposals, 885 immediately follow
two successful single-result lookups of distinct initial IDs in the same
part. The model chose those IDs in lookup order 869 times. The lookup pair
already ran backwards relative to a requested edge 112 times and the model
kept that order 108 times. Matching uses any requested directed pair in
the turn. It does not align a proposal to an intended step or assert that
the editor accepted it. An immediate repeated refusal cannot itself have
two preceding lookups.

For example, assignment `paths100-00233`, packet 2, offset 8, asks for
Silent duel → Bronze sailor and Silent duel → Rope trick. B and I propose
both arrows in reverse. C finds the two correct pairs in separate parts
and issues both arrows correctly. Both endpoint pairs have the destination
mentioned first in their respective C regions.

The 478 missing directed hits in B admit a second, purely mathematical
breakdown, applied **per turn** to the new edges still on the board.
Each step relaxes the preceding constraint and counts only the extra
matches. This is a hindsight bound on edge recovery, with no model credit.

1. Ignoring direction while retaining the delivered pairs recovers at most
   71. Match unordered pairs with multiplicity.
2. Allowing arbitrary re-pairing of the same endpoint incidences adds six.
   Search all subsets of the requested edges. Each label's total uses must
   fit its delivered incidence count, irrespective of side.
3. Replacing endpoint identities reaches the smaller of requested and
   delivered edge counts and adds 78 more.
4. Another 323 hits require additional edges. An absent edge can result
   from a stop, failed call or rollback. These are not 323 proven early stops.

## Proposed training experiment

Retain distinct SOP occurrences of an offered name through a learned
directed pair score inside wireVSS. Condition the score on the current
policy state and ordered span representations. Pool occurrence scores
back to the existing legal argument addresses only after scoring each
pair. The same representation can inform the first lookup, node creation,
both endpoints, the other tool logits and STOP.

Use the existing verified **training** traces to supervise remaining
directed relations at each prefix. Follow the recorded object references
from successful node creation and lookup to their arrow arguments. Where
several occurrences share an address, marginalize across them. Leave
unproven bindings unsupervised. At inference, only the current reading,
live world and committed results may update coverage. Keep all operations,
typed masks and stopping decisions inside the same learned policy. No
answer-bearing state, forced lookup order or endpoint swap is involved.
Test equal training data, weights at initialization and grouping, then
compare complete boards, misses, wrong directions, unwanted changes and
no-edit controls on unseen requests.

## Reproduction

Use sibling checkouts of wireVM-webmeet and nlu-demo. From wireVM-webmeet
the supplied offline evidence alone supports the first command. The
second command reads the same local archives used by regions134.

~~~sh
P=tools/simulation/occurrence140
node --test "$P/measure.test.mjs"
node "$P/audit.mjs" runs/rectangle108/networks115 "$P/evidence" --verify
~~~

For a clean checkout, use a fresh directory for the original archives.

~~~sh
P=tools/simulation/occurrence140
R=../nlu-demo/benchmarks/webmeet/results/context
D=$(mktemp -d)
tar -xzf "$R/networks115/cache.tar.gz" -C "$D"
tar -xzf "$R/decoder123/control/evidence.tar.gz" -C "$D"
for arm in paths100-regionparts134 paths100-regionwhole134
do
  tar -xzf "$R/networks115/$arm/actual.tar.gz" -C "$D"
  tar -xzf "$R/networks115/$arm/scores.tar.gz" -C "$D"
done
node "$P/audit.mjs" "$D" "$P/evidence" --verify
~~~

To write a separate copy, pass a fresh output directory and omit
`--verify`. The audit pins the [regions134 summary](../../../tests/lineage/simulation/regions134/full/summary.json),
each report, the policy and all packet headers and payloads. Each evidence
row gives the assignment ID, packet `i`, zero-based offset, setup and arm
results in the original edge order. In lookup events, part is zero-based
and position is the one-based call index. The uncompressed JSONL digest
is in the summary.

## What could flatter this result?

These are visible developer cases examined before writing this diagnostic.
The paths100 author brief requested explicit endpoint names at each
relation, which makes repetition unusually common. A score against the
assigned plan can differ from a human reading of the visitor's message.
Splitting also changes earlier outcomes, context, questions and stopping
opportunities. Matching by the number of resulting calls or delivered
edges conditions on an outcome. The counts cannot identify a causal
effect or predict performance on sealed requests.
