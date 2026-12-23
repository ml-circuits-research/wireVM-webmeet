# Legacy SOP replay census

This is a training-only audit of the 54,701 rows that lacked order in the
243,515-row paths100 schedule. The 188,814 other rows remain outside this
audit. Every original pack stays intact. No network, policy weights, learned
splitter, new reader output, held-out examples or authored text are used.

## Eligibility before execution

`inventory.py` verifies the restore147 A and B manifests against blank126
and the signed schedule. It joins the SOP, source row, numerical action labels,
training weights, masks, argument spans and the corresponding trace per
original pack and row index. Of 67 packs, 41,286 rows have complete old spans.
Of these, 24,054 are pure drawing and 15 mix drawing with another module.
The remaining 11,495 unaligned rows and 1,920 rows whose literal inventory
would change at read time stay in their original representation. They have
a status and an identity in the inventory. A mask never becomes a new label.

## Proof per row

1. Verify the original sentence, syntax and coordinate ledger. For B, format
   complete wire boundaries and prove that declaration order and every typed
   attribute are preserved. Reconstruct ordered SOP from the same reading.
2. Rebuild the historical editor state and transcript from the signed source.
   Reuse the already recorded assistant body syntax and actual bank question,
   with the source's own representation. Hash the original graph over every
   typed feature, edge, address, memory boundary and decision marker. Require
   equality with the saved input4 graph before any action.
3. Re-execute the signed program on the old projection. Each slot, marker
   position and STOP must equal its saved physical position. Recompute the
   full tape fingerprint after every linked effect has been emitted and
   require the original fingerprint through the last marker.
4. On the same prior state, create a fresh transaction with the signed Pages
   editor's ordered projection, nominal spans, knowledge composition,
   parameter rules and independent receipts. Keep all original operations,
   subjects, argument identities, roles, ordering and STOP. Recompute their
   numeric positions with the editor contract and verify the real receipts.
   Every earlier literal must retain its exact identity and mention spans.
5. Require equality of typed effects, scene, focus, pending question, session,
   previous transcript, response and follow-up question. Also report UI
   presentation differences separately. A receipt formatter can display
   several changes while the underlying committed answer remains identical.
   Distinguish refusal, broken binding, unverified state and altered effects.

The transcript is a recorded input. These checks establish availability of
the new representation with the original history, not that the reprojected
policy will make the same decisions or generate the same future histories.
The replay is a supervised audit. Its success rate measures no model ability.

## Exchange provenance

A literal or sentence can occur more than once on different drawings.
`exchanges.py` recovers the original episode index using authenticated
training records from menu36, the original exchange pack and the archived
question order. It requires the earliest and latest monotonic matches for
the retained 9,150 of 9,822 rows to agree. The signature includes the
original label hash, syntax, previous turns, body, answer and reply syntax.
The actual worlds and earlier calls come from that index. The 147 pointer
and the chronological pointer are both recorded. Neither can substitute for
the full physical input and execution hash. Unscored setup steps with no
recorded reply remain unresolved.

## Running offline

Use the project's Python environment with NumPy. The four independent
lanes read only signed sources. Each lane writes under a fresh tag in
`runs/restore156`. Run the final report after all four have completed.

```sh
python -Bu tools/simulation/restore156/inventory.py a
python -Bu tools/simulation/restore156/run.py pilotE --probe
python -Bu tools/simulation/restore156/run.py fullA 0 4
python -Bu tools/simulation/restore156/run.py fullA 1 4
python -Bu tools/simulation/restore156/run.py fullA 2 4
python -Bu tools/simulation/restore156/run.py fullA 3 4
python -Bu tools/simulation/restore156/report.py fullA
python -Bu tools/simulation/restore156/archive.py fullA
```

The report independently accounts for each inventory row and validates all
lane signatures, operation sequences, projected pointer bounds, preserved
state hashes, STOP locations and eligibility. The compact gzip records use
pack key plus original index. They include numeric replacement targets for
verified rows only. No original pack is modified and no replacement pack is
attached to a fit by these commands.

## Attempts

Pilot A configured independent transactions after the coordinator had closed
over the host. That adapter error made matched inputs appear refused. Pilot B
builds the historical and deployed hosts separately before creating each
coordinator. All 24 sampled rows outside the older exchange pack then
verified. Only two of 23 sampled exchange rows had enough local information
before reconstructing their signed ancestor. Both pilot archives retain the
original scripts, lane header and row receipts.

One C reservation never started. The executed C probe stopped at the first
conversation opening. A question is visible on the first turn and enters the
stored transcript only once that turn ends. D fixed that distinction and
verified 37 of 47 rows. Seven historical readings needed the same lossless
declaration formatting as the current turn. In three others the archived
translator appended the relation after the original link arguments, while
the menu lists that slot second. The named slots and numerical targets keep
their original order. Only serialization follows the archived producer.

E verified 46 of the 47 preselected probes. The remaining row is an old
dialogue update. Its original producer appended the act after the value.
The generic menu emits act before value, and the source hash rejects the
different serialization. The row stays unchanged. These 47 probes exercise
different shapes of data and do not estimate the fraction recoverable over
the full schedule.

The pilot archives contain the original source versions at the recorded
paths. Extract into a separate working directory to avoid overwriting current
files. The C failure record binds the original log hash to the failing adapter.
The full report and compressed index use original row IDs and record
checksums for the old inputs, outputs and replacements. The raw training
requests and original packs remain at their registered sources.
