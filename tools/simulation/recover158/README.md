# Training on a real unresolved lookup

This is a training-only pack feasibility study. A visitor requests a node
in one message and only mentions the same proposed title in another.
Both start on the same board with the same focus. Can the corresponding
two actions still execute when the prefix contains the same missing lookup?

**88 pairs on 74 training families support this comparison.** Every action
was supplied by a forced training replay. No learned policy chose any action.
These numbers measure label feasibility. They cannot measure improvement in
the model or the chance of recovery in free use.

## What changed

The original Opus messages and typed readings come from
[pairs96](../../../tests/lineage/simulation/pairs96/packs.json). The
[sketch127 family split](../../../tests/lineage/simulation/sketch127/packs.json)
reserves all earlier development families and prior exclusions before any
selection. Of 255 archived node-related records, 72 belong to reserved
families, one has no eligible counterpart and 182 form 91 complete pairs.
No new text, syntax, goal or board was constructed.

The experiment uses the unweighted wireVSS input4 host and joint93 editor
parameters. It reads the frozen intact SOP input without applying a boundary
model. Every case must reproduce the original initial encoding digest.
For each message it executes the original teacher command, then independently
executes a lookup followed by that command on a fresh copy of the same board.
The main lookup uses the original typed node name only when it is physically
offered as a current value on both sides. The second action is always the
original creation or acknowledgement. Every run includes a STOP decision.

[Replay receipt](../../../tests/lineage/simulation/recover158/a/summary.json)
and [pair dispositions](../../../tests/lineage/simulation/recover158/a/pairs.jsonl.gz)
come from CPU job `gpu-3d819504ac71`. The full archive in
`runs/recover158/a/` retains 776 attempts with real calls, physical addresses,
observations, target offsets, receipts and responses. An expected action
or observed status is never passed to a policy for inference.

| Exact requested title on both sides | Pairs | Included |
| --- | ---: | ---: |
| Both missing | 89 | 88 |
| Both found | 1 | 0 |
| Both ambiguous | 1 | 0 |

* The active name resolver expanded `Site-Lead` to `Site-Lead sitting` on
  the original edit in `pairs96-15dfdf95f46a90213f51`. This changed the
  requested board even without the extra lookup.
* In `pairs96-cc9ae4a25f00b887cd84` the lookup succeeded. Discussion focus
  moved to another object for the acknowledgement.
* In `pairs96-5b6dd71d4416be27a315` both ambiguous lookups preserved the
  intended end state. Ambiguity remains a separate control.
* All 24 eligible empty-board pairs and 64 populated pairs survived. Every
  accepted edit produced a different response because the host describes the
  missing lookup. All accepted remark replies were unchanged. This study
  ends at the transaction. A later turn must carry its actual new reply and
  syntax. No original reply is silently copied onto a changed transcript.
* The 88 retained titles are distinct. All 176 missing results recorded
  skipped evidence terms for the unfamiliar name. All 176 retained the
  original lookup hint, had no match and required no correction. Requiring
  an empty list of skipped terms would eliminate the entire comparison.

The remaining shared current pointers supply 206 separate control trials per
side. Both sides returned missing on 187, found on ten and ambiguous on four.
The other five differ between messages. These controls measure the effects of
the selected hint and its local SOP context. None supplies training labels.

## Physical representation

The two outputs have the same pair order and the same operation and argument
targets through STOP. The inserted lookup adds three physical rows. From the
first decision the order is choose, lookup, outcome, choose, original command,
published results, choose. The initial choose stays exactly where the live
policy emits it. That lookup **has no supervised gold row**. Dropping its
operation loss alone would continue to train incorrect arguments. The two
remaining gold rows point to the original command after the lookup and the
terminal STOP. The real query pointer stays in the lookup event.

The original arm checks every physical symbol in the replay against the
original training pack, including typed links, values, roles and learned
buckets. The recovery arm checks the actual missing status and query address,
the lookup-to-outcome link, current input ownership and matched name identity.
The CPU batch test reads every graded row through the original trainer's
`Batches.batch`. The pilot uses the existing base trainer. Auxiliary caches
requiring one gold label per physical marker need an explicit remapping before
they could use this representation.

[The packing receipt](../../../tests/lineage/simulation/recover158/a/packs1.json)
records 176 rows in each arm. Both carry 88 new node targets, 88
acknowledgements and 176 stops. The original arm has 352 physical choices.
The prefixed arm has 528, with exactly 176 ungraded lookups. The corresponding
[worker ledger](../../../tests/lineage/simulation/recover158/a/jobs.json)
includes the cancelled queue reservation and the completed CPU job.

## Reproduce

From wireVM-webmeet run through a registered CPU worker. The replay accepts
a new run tag and verifies existing files for equality. The pack step is
locked to receipt `a`, with a fresh directory name for each packing attempt.
The script never registers either pack in a training schedule.

```sh
node tools/simulation/recover158/replay.mjs a
node --test tools/simulation/recover158/archive.test.mjs
"$HOME/nlp-venv/bin/python" -B tools/simulation/recover158/pack.py a packs1
```

The raw archive holds `header.json`, `attempts.jsonl.gz` and
`matched.jsonl.gz`. The latter contains both arms for each retained input.
The two physical `input4` packs are stored in the run's packing directory.
Use `host(config)` in [transaction.mjs](transaction.mjs) to open the same
typed executor without loading weights. Its one-action verifier is specific
to these twins. A longer graph needs the same checks at its own decision
indices, a complete original suffix and a separate final effect proof.
