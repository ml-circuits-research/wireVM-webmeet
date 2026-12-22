# Recovering a missing diagram reference

This is an offline development experiment. The caller supplies the operation and current policy pointers. No decoder, action selection, edit, state update or training code is included.

The entry point in `resolve.mjs` is `resolve95(c, scene, query, focus, scope, {type, args, mem, evidence}, raw)`. Use full operation names and original argument IDs. Supply the exact result from `lookupObjects` and the unmodified current SOP scope. Keep the ordinary validator before it and the selected operation's validation and transaction after it. The result and resolution are returned separately. Record a single receipt, and add the resolved reference once on success. Preserve the raw lookup in that receipt. No new tool call is made.

| Setting | Eligible recovery after a missing lookup |
| --- | --- |
| Off | None |
| `c.resolution95 = 'strict'` | A unique imperative predicate points to a complete, exact object label in its first nominal complement. |
| `c.resolution95 = 'evidence'` | A clause, a typed edit value, a matching step modifier or part of a description locates the complete subject. Live lookup must uniquely support its label, properties, position, reference to focus or relation to a named anchor. |

A valid, guessed, ambiguous or conflicting direct result is retained verbatim. No partial or guessed fallback is promoted. Every candidate keeps its own lookup result, type of evidence, source wires, coordinates and prior use. A tie stays a tie after excluding a used object. A new label or property value requires a separate typed pointer after the old subject. The lookup tool cannot see arguments of future actions. It abstains on extra unassigned nominals. A missing quoted name cannot be reinterpreted as a colour or the current focus.

## What to measure

Run each fitted policy unchanged, separately, on the same pinned development panels and initial worlds. Compare the existing tool, strict and evidence arms. Also run the alternative binding on identical pre-call states and policy arguments to separate parameter changes from changes in subsequent model decisions. Test the freely decoded full conversations independently, allowing the policy to see the actual outcomes. Include empty boards, names absent from the board, later turns, unrelated commands, competing objects and requests with no edits.

Report raw counts of valid, missing, ambiguous and guessed hints, recoveries by class, correct targets gained and lost, wrong-object writes, unexpected writes, rejected edits, final board and focus, message and conversation outcomes, and latency. Preserve paired receipts and display the denominator of calls eligible for recovery. No aggregate score. Hand-constructed fixtures only check implementation invariants.

A unique board hit cannot prove the visitor meant that object. SOP preserves attachments and can misplace them. If incorrect edits appear on absent-object or wrong-role controls, keep the new arm off. A follow-up contract could let the learned policy choose a current nominal span as an explicit subject, separately from the replacement value, and optionally bind a relation anchor. Trial that contract only on replay-verified labels. No missing span should be supplied by the tool.

## Reproduction

Run `node --test tools/simulation/resolution95/*.test.mjs` from the repository root. The original harness in `resolve-v1.fixture.mjs` omitted the optional issue catalog and failed at fixture construction. The current harness imports a fixture adapter declaring an empty issue catalog. The SOP inputs and assertions are identical. `evidence.test.mjs` adds direction, near-tie and independent clause controls.
