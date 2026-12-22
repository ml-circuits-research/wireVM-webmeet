# Local arrow direction and complete names

This is an isolated drawing experiment. The demo and training pipeline do
not import it. Select `c.links99 = 'local-v1'`. For independent comparisons,
set `c.links99Operations` to a list such as `['tool.draw-arrow']` or
`['tool.draw-rename']`. A future adapter inside the selected drawing tool
would call `links99(c, scene, a, scope, {type, args, mem, evidence})` after
the VM validates the call. Supply the original call type and argument IDs,
the unpacked parameters in `a`, and the unmodified SOP scope.

Use the current resolver if no `resolution` is returned. Otherwise append the
one resolution and pass `resolved` straight to normal validation and edit.
Preserve the existing contradiction and rollback paths. Never run both
resolvers sequentially. The helper reads current value pointers and board
objects. It makes no edits, lookups, policy decisions or extra calls.

## What can change

- An arrow can swap **the two selected nodes** in one connected SOP clause.
  A relation inside an endpoint, such as “from” in “third from the right”,
  describes that node's position. The existing orientation code sees only
  external directional links. Receipts preserve the original pair, anchor
  IDs, source coordinates, ignored links and effective direction.
- A name can grow to a complete offered nominal containing the selected
  current value. Existing names, competing subjects, repeated occurrences
  and unrelated attachments are protected. A rename keeps its node ID.
  A label edit keeps both its property and node. A missing operation,
  missing operand or unavailable literal remains unresolved.
- `draw-reverse`, `draw-redirect` and `draw-reconnect` express different
  actions. Switching one to another or replacing an edge or node would
  change a policy decision. The helper leaves all three untouched.

### Duplicate endpoints

The integrity rules and the responses to reviews 79 and 81 reserve subjects
for the policy. Earlier successful lookups can identify mentions of selected
objects. They do not grant a second endpoint when the policy uses the same
ID twice. The legacy `arrowParameters` substitution in that case falls
outside this contract. This trial retains the duplicate for rejection by
the existing self-link check. Two explicit endpoint pointers in endpoints91
can each resolve independently, but a collision still cannot authorize a
third object. An explicit pending anchor plus a selected completion belongs
to the separate complete-link contract. Neither extension is enabled here.

## Seen training controls

Run `node --test tools/simulation/links99/links.test.mjs` and
`node tools/simulation/links99/probe.mjs` from the repository root. Add
`--rows` to the second command for raw per-ID receipts on stdout. It reads
the five frozen `runs/contrasts96-*/scene.jsonl` shards pinned by the
[collection](../../../tests/lineage/simulation/pairs96/collection.json).

The probe uses assigned training calls, then deliberately swaps the two
nodes, duplicates the first endpoint, or selects an available first or
last name token. Counts compare exact parameters before editing. Neither
VSS policy ran. The same examples informed development.

| Control | Cases | Existing exact | Local exact | Gained | Lost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Arrow as assigned | 1,433 | 1,429 | 1,433 | 4 | 0 |
| Arrow reversed | 1,433 | 1,119 | 1,223 | 250 | 146 |
| Rename as assigned | 759 | 758 | 759 | 1 | 0 |
| Rename first token | 378 | 221 | 317 | 112 | 16 |
| Rename last token | 378 | 215 | 317 | 112 | 10 |
| Node as assigned | 127 | 126 | 127 | 1 | 0 |
| Node first token | 63 | 56 | 50 | 5 | 11 |
| Node last token | 63 | 52 | 49 | 5 | 8 |

On the separate 1,433 duplicate controls the existing code substituted a
different node 1,141 times, matching the assigned arrow 1,137 times. The
local helper made zero substitutions. No credit is due for a supplied
endpoint that the policy omitted.

Try arrow and rename separately on actual policy calls. Keep node creation
as an experimental control because it lost more partial names than it
recovered. The probe supplies the right subjects and previous lookups.
It cannot measure how often a policy selects them, chooses a wrong action,
misses a call, or causes unwanted edits over a whole conversation.
