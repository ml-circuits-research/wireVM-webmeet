# Does the draw-find pointer identify the right object?

This audit uses the **training fold only**. Its inputs are the 5,811 paired
rectangle108 programs retained by consistency114, their original SOP readings,
the verified starting boards, and the same five input4 training packs used by
repair112. The full view includes a preceding remark. The bare view is the
previously verified standalone instruction. All results here are diagnostics
on seen material. No extra data, message interpretation or deployment change
is involved.

## Reproduction

Submit the following commands through pworker from the wireVM-webmeet root.
Use the Python environment with the original training dependencies. Keep the
recorded editor, menu, policies and pack versions fixed. The inventory names
the required source hashes. Re-running a job on a different VM needs a new
experiment and receipt.

```sh
dir=tools/simulation/denotation117
py="$HOME/nlp-venv/bin/python"
node --test "$dir/lookup.test.mjs"
"$py" -B "$dir/test_metrics.py"
node "$dir/audit.mjs" a 0 1 1
node "$dir/audit.mjs" a 0 1
"$py" -B "$dir/verify.py" a
```

The first audit command checks packet 0. The next covers packets 0 through
119 and checks existing receipts before resuming. To parallelize, send six
jobs with arguments `a i 6` for i from 0 through 5 and verify once all finish.
The editor runs with no neural weights and no fresh reading. Each attempt is
one explicit supervised lookup on a savepoint. It must leave the board, focus,
revision and pending state intact. Every outcome, including an exception, is
rolled back. The only prefix before a second arrow lookup is its original
verified first lookup. No subsequent edit or corrective parameter rule can
repair a missing or incorrect target.

`verify.py` independently checks the address lists against both physical
training masks, the original object identity and endpoint order, and the
alignment of shared addresses. The original aggregate and raw records are
in [the audit archive](../../../tests/lineage/simulation/denotation117/).
The verified inventory has SHA-256
`9f3e02161821e7539b0ea09147e0df11fbbb339a53601ed8b1a66b5606396e2c`.

The independent policy probe loads this exact inventory. It consumes the
unchanged training batches and the reference prefixes. The recorded query
choices and outcomes are consulted only after neural scoring. The order74
probe also reproduces the prior evidence114 exact decisions and probabilities
for the given query. Use one job per group 0 through 4 and collect once.

```sh
dir=tools/simulation/denotation117
py="$HOME/nlp-venv/bin/python"
stage=order74
for group in 0 1 2 3 4
do
  "$py" -B "$dir/probe.py" a "$stage" "$group"
done
"$py" -B "$dir/collect.py" a "$stage"
```

Use `stage=repair112` for the follow-up with the trained archive present.
The original `probe.py --collect` failed when a field named `paired` was
used both for a manifest digest and a comparison table. Its source is
preserved because each successful worker signed that file. Use the separate
collector above on those same worker traces.

## Reading the counts

The 188 remark controls contain no lookup. The other 5,623 rows each start
with one lookup. A further 713 lookups are second arrow operands. In O1 the
first arrow operand is the source, in V1 the destination. The intended object
comes from the verified plan and its ordered lookup outcomes, independently
of where an operand occurred or which item had focus.

The real lookup was run for every legal query address on each board.
All 6,336 supervised pointers in **each** view found the intended object
without guessing, dropping information or changing the recorded basis.

| View and lookup | Queries | Legal addresses tried | Queries with another strict hit | Queries with a narrow alternative |
| --- | ---: | ---: | ---: | ---: |
| Full, first | 5,623 | 470,050 | 4,853 | 3,306 |
| Bare, first | 5,623 | 391,295 | 4,833 | 3,324 |
| Full, second | 713 | 73,253 | 707 | 669 |
| Bare, second | 713 | 63,235 | 705 | 672 |

On full first lookups, narrow alternatives exist for 1,142 of 2,138 O1 rows
and 2,164 of 3,485 V1 rows. Arrows account for 258 of 267 source-first cases
and 419 of 446 destination-first cases with such an alternative. Across
997,833 candidate trials, 12 were rejected by the editor, all from three
addresses on one training request, `rectangle108-11559-whole-0`, each tried
at both steps in both views. These combine contradictory positions. None was
the supervised pointer. The underlying exception is retained in the audit.

- **Exact** means the original address won.
- **Strict** means one object was found, it was the intended object and
  nothing was guessed or skipped. A different address may satisfy this by
  coincidence. An opposite arrow endpoint always counts separately.
- **Narrow** includes exact plus strict alternatives with the original lookup
  basis. Both addresses must have one occurrence in the instruction alone,
  overlap the supervised reference and avoid the other anchor. The anchor
  check covers the other arrow endpoint or a supplied value or name.
- **Requested** means the operation head actually preferred draw-find.
  **Clean query** also requires exact previous operation and argument
  decisions. All argument predictions are still conditioned on the
  reference operation. A correct forced argument after a different operation
  cannot be claimed as a successful model call.

Under `runs/denotation117/a/`, `audit/part-*.jsonl.gz` contains all addresses,
source spans, evidence and observed results. `inventory.json` and `index/`
contain the checked summaries and per-pack joins. Each stage's
`part-*.jsonl.gz` retains model decisions. The report breaks down first and
second lookups by cell, role, reference method, writer, pack, operation and
focus. The origins table separates catalog, remark, instruction and shared
hints. In the inventory, `narrow` counts extra addresses. In a policy report,
`narrow` counts queries whose winning address meets that criterion, including
the supervised address.

## Frozen order74 probe

The [wireVSS order74](../../../tests/lineage/simulation/denotation117/)
worker archive starts with SHA-256 `8220e1b6ab3a43d5`. The measurements
are in `runs/denotation117/a/order74/part-*.jsonl.gz`, joined in
`report.json` with SHA-256
`b332c90e06a0e0115c54f803e518c3ded57afcf2a0ed8fdca4133ec397569439`.

| Teacher-forced query | Count | Exact | Narrow | Strict | Requested and strict |
| --- | ---: | ---: | ---: | ---: | ---: |
| Full | 6,336 | 2,760 | 3,887 | 4,070 | 3,775 |
| Bare | 6,336 | 3,227 | 4,458 | 4,693 | 4,612 |
| Full, both arrow queries | 713 | 74 | 117 | 126 | 119 |
| Bare, both arrow queries | 713 | 144 | 213 | 226 | 225 |

The full model selects plausible alternatives on 1,127 of the 3,576
address misses. Correctly resolving a hint is only part of the problem.
For 446 V1 arrows, the first query should identify the destination in the
recorded plan. Instead it strictly identifies the source 169 times in the
full view and 299 times in the bare view. The intended destination is found
58 and 72 times respectively. For the 267 O1 arrows, the first query
strictly identifies the intended source 162 and 229 times. Query order
alone cannot establish whether a completed arrow would be reversed.

### Candidate training test

If this gap persists after repair112, compare the same training schedule
with one change to the supervised query loss. Keep the original address and
consider only narrow alternatives. First confirm that the alternative still
resolves to the intended object on a second board preserving the reference,
and that substituting it leaves the original final board and focus intact.
Use the original label alone when these proofs are unavailable. For a
verified set S and legal addresses A, use
`logsumexp(logits[A]) - logsumexp(logits[S])` with unchanged sample weights.
This reduces to the original cross-entropy for singleton sets. Keep all
operation, argument order and stopping supervision fixed. Compare exact
addresses, both ordered endpoints, unrequested edits and complete boards
in free-running trials separately. No loss or serving change is enabled here.

## What could flatter this result

All boards and both views are known training data. The model sees the
verified prefix even when it would have made an earlier error. A correct
object on one board can be accidental. On training row
`rectangle108-00000-whole-0`, the selected object also happens to be the
leftmost one. A catalog position and an incidental pronoun in the remark
can both hit it. Even a narrow match can omit a necessary qualifier on a
different board. None of these counts measures a completed edit, an
independently generated plan or performance on new messages.
