# Coordinated branches in syntax v3

22 December 2026. This is a development experiment on the 300 visible decomposition90 messages in nlu-demo. All author boundaries were available during analysis. The author of this experiment also wrote the independent suite. Keep these examples out of independent evaluation.

[The original projection](../../../models/common/circuits.mjs) separates clause groups. A clause can also have a coordinated complement where each branch contains its own relation. This experiment asks whether a policy can understand each branch with the same governing clause.

## What is copied

[The projector](project.mjs) takes the original 3a circuits as its starting point. It uses the existing conjunct references, typed slots and source coordinates. After removing the coordination link there must be a common prefix and distinct branches. A branch must have no dependency on another branch. The prefix must occur before every branch in the reading. Each new unit retains the shared wires and one entire branch. The corresponding reference points to that branch instead of the coordination. The join and original coordinates are recorded separately. Nested alternatives stay together.

- **nominal92** considers a clause with a coordinated nominal complement. At least one branch must contain an attached clause or relation.
- **parallel92** also considers coordinated targets of a relation and sibling relations pointing from the same governor.
- **lists** is a structural diagnostic for extending these conditions to bare lists. It has no prediction mode.

The learned policy still chooses every operation, argument and stop. A shared prefix may include an action that should happen only once. A correct boundary can therefore make the drawing worse.

## Structural observations

The [summary](2026-12-22.json) and [per-message records](2026-12-22.jsonl.gz) use the original gap criterion. A boundary counts if the author put the split between the preceding branch's last coordinate and the next branch's first coordinate. A fully aligned message has no missing or extra boundaries. These numbers measure source positions only.

| Suite | Author gaps | Original misses | Original extra | New correct / extra with nominal92 | New correct / extra with parallel92 | Fully aligned, original → nominal92 → parallel92 |
|---|---:|---:|---:|---:|---:|---:|
| Independent | 192 | 31 | 14 | 10 / 0 | 15 / 3 | 69 → 75 → 74 |
| Dependent | 182 | 36 | 24 | 3 / 0 | 13 / 0 | 56 → 58 → 61 |
| Controls | 0 | 0 | 90 | 0 / 0 | 0 / 3 | 24 → 24 → 23 |

Of the 50 missed gaps with fewer than two independent clause heads under the original projection's definition, nominal92 recovers 8 and parallel92 recovers 23. The broader projection loses exact alignment on independent-042, independent-046 and controls-006. It adds another extra gap to each of independent-020, controls-053 and controls-099. Accepting bare lists recovers no additional gaps and adds eight more false control cuts.

The audit checks every projected unit against soplang-nlu's syntax schema, verifies reference closure, tracks all shared and retained wire IDs and repeats the partition after replacing every lexical surface and string slot with an identical placeholder. The original boundaries remain unchanged by design. In particular all 90 existing false control cuts remain.

Seven missed dependent boundaries cross a single clause with multiple modifier slots and discourse. The saved coordinates identify the owning wire. The reader's internal placement records also have a slot key and first and last word positions. Exposing those records, with an occurrence index for repeated slots, would permit a separate study of such cases without interpreting words here.

## Reproduction

From wireVM-webmeet, run `node tools/simulation/partitions92/audit.mjs`. The audit verifies existing dated files byte for byte. It uses frozen reader outputs and the archived structural diagnostics. It does not run a neural model.

For execution outcomes, register separate pworker jobs from nlu-demo. Run each of the following commands with SUITE set to independent, dependent and controls.

```sh
node benchmarks/webmeet/scripts/context/decomposition90/study92.mjs order74 "$SUITE" nominal92
node benchmarks/webmeet/scripts/context/decomposition90/study92.mjs order74 "$SUITE" parallel92
```

The runner uses the frozen whole reading and the normal circuit policy. After both sets finish, these commands pair the actual results with the existing same-policy components control.

```sh
python3 benchmarks/webmeet/scripts/context/decomposition90/links.py order74 components nominal92
python3 benchmarks/webmeet/scripts/context/decomposition90/links.py order74 components parallel92
```
