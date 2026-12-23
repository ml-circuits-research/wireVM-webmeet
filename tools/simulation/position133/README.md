# Learn where to point inside the current SOP reading

This is a wireVSS experiment matched to [paths100](../paths100). It keeps
the parent, training rows, order, masks, batches, labels, state and committed
history fixed. The live policy still decides every operation, argument and
STOP. The new weights only contribute to its argument scores. They never
select the input part, construct an operation or change an address.

## How the input is represented

The [source positions](../spans132/literals.mjs) for a current literal can
contain several intervals and several sentences. Position zero refers to
the first SOP source entry in the active part. Only an address already
available in the transaction can receive coordinates. No interval crosses
a sentence break. If the reading is unavailable the extra score is zero.

The [portable projection](geometry.mjs) emits 48 attributes of the
intervals and visible drawing plus 16 derived from references and labels
already published in this execution. Eight token hashes mark the local
context. No vocabulary identifies a node, verb, direction or relation.
The training cache and browser both use this projection.

Inside the [policy](adapter.py), the same eight-dimensional embedding is
learned for every token position. The address key combines all attributes
and eight embeddings through a 48-dimensional tanh layer. Its dot product
with a learned projection of each argument query is divided by the square
root of 48 and added to its usual logit. The browser applies the equivalent
factor in the dot product before the standard scaling. The new query
matrix starts at zero. The old policy is therefore unchanged before the
first update. Original signature and visibility masks remain in force.
A different argument can still change later actions through the next state.

## Reproduction

Use the recorded [pworker jobs](../../../tests/lineage/simulation/position133/prepare-jobs.json)
from the wireVM-webmeet worktree with the simulation directory on PYTHONPATH.
Reconstruct the paths100 packs and spans132 sidecars first. The cache is
disposable and pinned by file. Pass the same tag and stride as the record.

```sh
python -Bu tools/simulation/position133/prepare.py a PART 6
python -Bu tools/simulation/position133/schedule.py a
python -Bu tools/simulation/contrasts74/coverage.py position133
python -Bu tools/simulation/position133/probe.py NEW_RESULT_PATH
node --test tools/simulation/position133/runtime.test.mjs
```

The [pre-fit probe](../../../tests/lineage/simulation/position133/probe.json)
uses the first recorded whole and part batches from paths100. It checks all
visible prefixes in those batches, including the initial decision. It
compares the Python cache with fresh JS reconstruction, an initial zero
projection with the parent, and exported int8 scores on the actual WASM
kernel with the same weights in PyTorch. The nonzero test tensor is fixed
independently of the labels. No weights are saved in this test. This tests
implementation parity and trainability only.

The study cannot recover a label that is unavailable to the selected
operation. It cannot directly correct a missed operation or provide a
missing endpoint from a different part of the message.
