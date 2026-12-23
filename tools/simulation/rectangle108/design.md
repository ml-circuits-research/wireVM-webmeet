# Rectangle108 training design

Review 95.5 asks whether one edit after an unrelated remark and a
replacement mentioned before its subject are represented in the training
distribution. This campaign adds verified programs for all four combinations.
A writer receives only the project, intended effect, two exact mentions in
order, a proposed voice and the need for an unrelated opening statement.

## Assigned coverage

Each packet contains 100 different projects, 96 edits and four independent
observations that must leave the drawing and focus unchanged. Three writers
receive 40 packets each. Each writer receives different programs. No second
author is assigned a missing answer.

| Cell | First mention | Prior standalone statement | Edits per operation per packet | All planned edits | Observations |
|---|---|---|---:|---:|---:|
| O0 | Subject | Absent | 1 | 960 | 120 |
| O1 | Subject | Present | 3 | 2,880 | 120 |
| V0 | Value | Absent | 3 | 2,880 | 120 |
| V1 | Value | Present | 5 | 4,800 | 120 |

The eight operations cover outline colour, fill, named size, shape, rename,
grow, shrink and directed arrow. The quotas favour the sparse V1 cell.
They are training allocations, not estimates of how often a visitor will make
these requests. O0 remains a control from the same pool of topics.

For arrows, subject means the source and value means the destination.
A destination-first assignment reverses the two lookup calls while keeping
the directed edge intact. Every feasible pair of endpoint reference methods
occurs in each cell. Only a single node can be selected, so two references
that both rely on selection cannot designate distinct endpoints.

A grow or shrink example explicitly assigns a short contiguous phrase
to locate a direction in the eventual message. The target remains a
catalog pointer. These anchors are writing instructions and measurement
metadata. The deployed tool receives no list of phrases.

## Admission, proof and assignment

1. Inherit the exclusions and signed program ledgers through count104,
   including the eligible themes from contrasts96 and paths100. Preserve
   the count104 family fold before any scene or wording is chosen. Modern
   source schedules are also checked for owner exclusions. The train and
   development folds share no family inside this campaign. Some themes
   were used before the count104 split. Development here is a diagnostic,
   not a sealed transfer benchmark.
2. Assign every operation, cell and reference method before selecting a
   board. Use named, descriptor, positional and selected references on
   independently shuffled scenes. Witness the selected node in a separate
   transaction when a selection exists.
3. Reject historical board-and-call duplicates and repeated starting
   drawings or named effects within the campaign. Scenes with a common
   reference phrase can still share the same low-level call arguments.
   The inventory exposes that count separately. Preserve unsuccessful
   proposals in the attempt ledger.
4. Supply typed literal controls to the real editor. Record the original
   scene digest and the digest of the editor's initial SOP snapshot. The
   editor may reorder object fields during its SOP round trip. Their
   structures must agree exactly. Check each operation and slot, lookup
   target and evidence, STOP, undo history, pending state, final focus and
   complete scene delta. No policy or syntax reader is run for this proof.
5. A writing assignment is released only for a complete verified roster.
   The files in the subscription directories conform to the existing
   dispatch registry. This tool never contacts the writers or sends a job.

## Commands

Run in the existing training environment from the repository root.

```sh
node tools/simulation/rectangle108/plans.mjs runs/rectangle108-preview2 --preview
RECTANGLE108_READ=runs/rectangle108-preview2 node --test tools/simulation/rectangle108/design.test.mjs
node tools/simulation/rectangle108/plans.mjs
node tools/simulation/rectangle108/assign.mjs
RECTANGLE108_READ=full node --test tools/simulation/rectangle108/design.test.mjs
```

The first draft of the verifier compared serialized hashes before and
after the SOP round trip. Property ordering made an unchanged observation
fail that check. The failed proposal ledger remains in
`runs/rectangle108-failed-61d71b4381b24eeea1ae`. The verifier now
compares the editor's two snapshots and keeps exact structural equality
with the supplied drawing as an independent requirement.

Read `manifest.json`, `roster.json`, `families.json`, `packets.json` and
the compressed plan, choice and attempt ledgers under
`sop-llm-dataset/datasets/common/simulation/batches/rectangle108/`.
`writers.json` pins the separate assignment, order and subscription files.

## Frozen allocation

The uncompressed training plan ledger has SHA-256
`7139460d2797632be9cecc6a38806f171736a1923006d170587990ccb2e56267`.
The following counts come from `manifest.json` before writing or replay.

| Fold | Families | O0 edits | O1 edits | V0 edits | V1 edits | Observations | All |
|---|---:|---:|---:|---:|---:|---:|---:|
| Training | 230 | 746 | 2,207 | 2,257 | 3,655 | 368 | 9,233 |
| Development | 69 | 214 | 673 | 623 | 1,145 | 112 | 2,767 |

The 12,000 programs have 12,000 distinct initial boards and 12,000
distinct named meanings. They involve 2,341 board labels. The 11,520
edits use 9,639 distinct typed argument sequences. All 288 combinations
of operation, cell, stored subject rank and horizontal subject rank
occur. Both ranks distinguish first, interior and last. The 464
combinations of operation, cell and reference modes also occur. A family
receives 40 or 41 assignments. Failed proposals comprise 1,942 repeated
named effects, 11 overlapping anchors and seven unresolved targets.
None of those proposals was sent to a writer.

Training alone contains all 32 operation-by-cell groups and all 288
rank combinations, but 458 of 464 reference combinations. Six O0 arrow
pairs fall entirely into the development fold. Their from/to modes are
left/right, name/colour, right/selection, right/shape, shape/selection
and size/right. Preserve the family boundaries. Recount after authored
replay alongside prior training coverage before deciding whether new
training situations are needed.

## After writing

Exactly one `|||` delimiter is requested for a preceding unrelated sentence,
and none for a message without it. The delimiter is annotation only. Replace
it with a space before a whole-message SOP reading. Verify both mention
spans within the final part and measure their actual order independently.
The writer can violate the brief. A delimiter alone cannot establish
semantic unrelatedness. A typed witness cannot prove that the required
pointers will be present in the actual reader output.

Keep accepted, rejected, incomplete and corrected observations separate.
Use original source coordinates from a fresh reading and real endpoint
and board checks for any replay. A plan's assigned cell and literal
controls must never enter inference. Whole-family exclusions still apply
after writing. This design does not measure model accuracy.
