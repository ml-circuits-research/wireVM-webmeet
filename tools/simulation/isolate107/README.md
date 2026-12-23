# R95.5 E2 · Which clause supplies the literal arguments?

Development only. `boundary92` can keep two independent main clauses in a
single goal. Connectivity tells us what belongs together. It cannot tell
us which clause expresses the request. An imperative, a sentence at the
end or a short first sentence is insufficient evidence. This experiment
learns which components supplied typed literals in the training records.
The selected wireVSS policy still sees the full input4 state, including the
world, questions, prior exchanges and the complete current goal. It chooses
each operation, argument, call order and STOP.

## Supervision and limits

[The frozen blend86 schedule](../../../tests/lineage/simulation/blend86/schedule.json)
contains 217,041 turns in 117 sources. The
[order106 census](../order106/audit.py) identifies the admitted training
rows and verifies their packed operations. Only the blend86 portion is
read. For rows with scene records the collection checks the original
training split, parent, writer, input, admitted line number and typed call
digest. The original plan authors and existing executor verification supply
the supervision. The structural model receives no editor output, writer,
operation, user wording, board content or evaluation material as features.

Training labels come from the archived calls. We reconstruct the literal
inventory with the current ordered nominal span projection on the stored
SOP reading. This does not assert that every old packed inventory used
the same projection. A component has label one if any supervised call
references a current `vm.value` sourced exclusively from that component.
Every operation is included. A label of zero means that no such literal
was needed. An edit using a focused object and a catalog constant may
therefore have no positive label. No semantic judgement that an unused
component is irrelevant is available.

[islands.mjs](islands.mjs) uses undirected SOP references to preserve
subjects, complements, dependents and relations. A component must have a
single finite head and no ellipsis link. At least two such components
are required. Crossing spans and source coordinates shared by disconnected
subgraphs cause abstention. Unbound fragments and pointers with multiple
possible owners remain available. The gate sees slot counts, typed graph
roles, clause forms and structural source flags. It pools sibling features
symmetrically, without first or last position.

| Collection outcome | Turns |
| --- | ---: |
| No admitted scene coordinates available through this census | 54,355 |
| Scene with missing source coordinates | 346 |
| Fewer than two eligible disconnected clauses | 130,256 |
| Crossing components or shared coordinates | 189 |
| Ambiguous ownership of a supervised value | 5,334 |
| Eligible group without its own literal | 12 |
| One owner | 12,206 |
| Several owners | 13,245 |
| No current literal owner | 1,098 |

The last three groups supply 26,549 messages from 10,390 original parents.
The drawing-only subset has 6,986 one-owner, 10,419 multiple-owner and
10 zero-owner turns. The other messages mix goals or contain no drawing.
All exclusions affect only this secondary training job. They leave the
editor schedule and its weights untouched.

## Internal check

As in boundary92, use SHA-256 of the original parent, first eight hexadecimal
digits modulo five. Fold zero is for selection and internal diagnostics.
One parent has total loss mass one. Fit a linear head and a 24-unit tanh
head for 16 epochs using seed 731, batches of 1,024 and AdamW at 0.005.
Use the lower parent-weighted cross entropy in the final epoch. The tanh
head reached 0.26064 against 0.35194 for linear, with 11,396 of 12,632
component labels correct on 5,267 messages from 2,050 parents. JavaScript
and Torch agreed on all component decisions. See the
[fit](../../../tests/lineage/simulation/isolate107/a/fit/fit.json),
[held predictions](../../../tests/lineage/simulation/isolate107/a/fit/held.jsonl.gz),
[raw masks](../../../tests/lineage/simulation/isolate107/a/fit/scope.jsonl.gz) and
[verification report](../../../tests/lineage/simulation/isolate107/a/fit/verified.json).

The two hard variants both require exactly one predicted owner. An exact
tie, several positives or no positive leaves every argument available.
`marked` requires an SOP source boundary between the owning component
and each removed component. `all` also accepts unmarked disconnected
components. Graphs already divided by boundary92 may contain inherited
or contracted links, so the experiment leaves these projected parts alone.
Of the 5,267 held training messages, boundary92 split 2,793. The two
variants could affect the other 2,474.

| After boundary92 | Marked | All |
| --- | ---: | ---: |
| Messages with any masked literal | 1,723 | 1,730 |
| Correctly scoped single-owner messages | 1,380 | 1,382 |
| Wrong component chosen when only one was needed | 94 | 94 |
| Several owners needed and at least one lost | 213 | 216 |
| Mask applied despite no supervised current literal | 36 | 38 |
| Messages losing at least one supervised binding | 307 | 310 |
| Individual bindings lost | 546 | 550 |

These figures compare the mask with existing typed labels. They measure
neither editor success nor the quality of an alternative legal pointer.
The main editor trained on this distribution. Fold zero also selected
the gate. Both can flatter results. A further 1,473 held messages shared
an exact structural feature fingerprint with training. For `all`, a
binding was lost in 57 of 509 masked messages with repeated structure
and 253 of 1,221 with new structure. Two hundred sixteen of the 310
losses came from messages needing several owners. This is a reason to
test a soft alternative and to report unwanted edits separately.

## Reproduction

Use the project Python with Torch and NumPy. Submit the data and model
commands through pworker from the repository root. Use a fresh destination.
The collection expects the pinned order106 training registry under
`runs/order106/coverage` and the admitted training scene archives.
The existing archived records suffice for fitting. Rechecking actual
boundary92 cuts also requires the original scene files.

```sh
code=tools/simulation/isolate107
out=runs/isolate107/new-study
node "$code/collect.mjs" "$out"
python -B "$code/train.py" "$out"
node "$code/verify.mjs" "$out"
node --test "$code"/*.test.mjs
```

[inputs.json](../../../tests/lineage/simulation/isolate107/a/inputs.json)
lists the training sources and omissions.
[records.jsonl.gz](../../../tests/lineage/simulation/isolate107/a/records.jsonl.gz)
stores per-component features, labels, original family and source coordinates
without visitor wording. The raw verification file keys each row by its
source serial and admitted training index. All earlier evidence is retained.

## Development integration

Load the frozen blend86 wireVSS archive with circuits disabled. Its SHA-256
is `acdc41676d8abe9d8d7cc6b1192d003e8c325727df5829ad7e1ca92201ab16a9`.
Record the actual policy SHA in the harness and keep the existing
parameter rules fixed. Passing the optional source-tree `archive` path
to `installScope` additionally verifies it there. The default gate
directory is `tests/lineage/simulation/isolate107/a`.

```js
const {installScope}=await import('../isolate107/project.mjs')
const s=installScope(model,{mode:'marked',observe:e=>scopeEvents.push(e)})
files.push(...Object.keys(s.sources))
installCircuits(model,s.projector)
```

The hard variant changes only a local copy of the argument type mask for
the chosen current literal addresses. It requires the inert zero class.
The original graph, memory addresses, control positions, domain tables,
world state and committed history stay intact. Later tool results append
their actual types. The policy can make a different later decision after
an argument changes a receipt. Keep any new run separate from historical
scores. The optional observer records scores, source spans, owner evidence,
excluded handles and the reason for abstention.

## Optional soft comparison

[network.patch](network.patch) is an explicit forward primitive for
review. The original hard comparison does not need it. It contains no
gate, parser, caller, executor, thresholds or saved answers. It only
accepts a fixed finite nonpositive offset vector for current literal
addresses. The network applies these offsets before argument argmax,
also in its read-only probe. When active the trace includes
`beforePrior` and adjusted `scores` at each slot. Both condition on the
same already selected prefix. A different earlier pointer can change
later scores. Only direct paired runs establish the full counterfactual.

The optional primitive is present from 52fc4b0. Its effect is disabled by default.
To check that the patch matches the current implementation without changing any
files, use `git apply --reverse --check tools/simulation/isolate107/network.patch`.
Use the proof in `tests/lineage/simulation/isolate107/b` for both hard masks on this version.
The separate [prior installer](prior.mjs) requires version 1 of that
primitive and the exact source transition from
`ea31413a5d1f6ee1a08bffdaf73deb9ab534bb77618fdc449e0699c1e626690d`
to `5089e94f989bdd8000084df9b98aff0ae2a68d05185d9e17f9b3da1aabe714e2`.
No source is substituted when running the experiment. For future hard
comparisons after a source change, put identical inputs, records and fitted
weights including the fit and held logit files in a fresh folder and run
`verify.mjs` there. Keep the original verification intact.

```js
const {installPrior}=await import('../isolate107/prior.mjs')
const s=installPrior(model,{mode:'prior',observe:e=>scopeEvents.push(e)})
files.push(...Object.keys(s.sources))
installCircuits(model,s.projector)
```

For each exclusively owned current literal the additive adjustment is
`log P(component supplies a literal)` from the independent binary head.
There is no ownership threshold or multiplier. Several components can
receive high probabilities. Shared and unattributed values, constants
and references receive zero adjustment. This can favor an unattributed
value over an uncertain literal. Structural probability and the editor's
own pointer score may already express some of the same information.
The soft variant guarantees that every legal address remains selectable.
It does not guarantee improved accuracy.

Use `mode:'zero'` for an otherwise identical placebo. After the
primitive is present, the optional pworker check
`node tools/simulation/isolate107/forward.mjs` compares the original,
zero and prior runs on the first eligible intact training turn without
history in each available operation and ownership category. It checks
complete placebo traces, first operation logits, legal score keys and
records floating-point residuals. These fixtures are engineering checks
only. No published build, grade, policy weight or original label changes.
