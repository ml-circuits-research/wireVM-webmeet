# Can wireVSS learn when to stop drawing?

Compare `progress122` with [paths100](../../../tests/lineage/simulation/paths100/schedule.json).
Start both continuations from the same `order74` archive. Preserve all scheduled
sources, exclusions, labels, pointer domains, masks, weights and shuffled batches.
The new experiment changes one part of the operation head. It adds a learned
score to every logit, including STOP, before the ordinary operation choice.
The original policy still selects every argument and the executor still
validates every call. There is no second classifier or forced stop.

## What is observable

[features.py](features.py) builds each prefix from numeric packed SOP symbols.
[runtime.mjs](runtime.mjs) uses the current policy input and the same graph
references in the browser. The channel uses the following observations.

- Counts of world wire types and surrounding input wire types. The last
  input `channel.turn` declares the current graph through member references.
- Counts of current member types, clause forms, adjacent forms, slot roles
  and reference roles with destination types. The first and last members
  describe SOP storage order. They may differ from spoken token order.
- Current `vm.value` addresses, their direct syntax sources and the sources
  linked through `vm.evidence`. A shared source counts once per address.
  Exact equality between the encoded `vm.value.text` and initial
  `draw.node.label` values contributes only aggregate counts.
- Types in prior execution blocks, head types of the two most recent blocks,
  counts of previous event types and the latest block, and typed statuses of
  `draw.result` and `draw.outcome`. A rejection remains a rejection.
- Direct execution references to offered addresses, their reuse, covered
  syntax members, node references to existing and published handles, and
  newly published node labels matching a current value. A typed result can
  reference a node too. These counts describe observed links, not intentions.

The first choice sees only the initial input. The extractor consumes execution
wires through each successive choose marker and emits a fresh snapshot.
Registration separately checks every marker against the original packed
offsets. Expected actions and targets never enter the count function.
The browser sees only the prefix from its own actual executions.

The learned vocabulary contains structural keys. Raw words, literal hash
values, physical IDs and matched names never become coordinates. Equality
uses the existing 32-bit value codes, so collisions remain possible.
The packs do not preserve exact spoken order, every occurrence of a repeated
word, semantic ownership of a shared clause, or an authoritative count of
user goals. The initial board count does not track later renames and
deletions. Published handles can become stale. A used address can have
several source members and a reference can be wrong. An unsuccessful call
may publish only a rejection with no typed links to its attempted arguments.
The head sees event types without reconstructing rejected calls from text.

## Training and checks

The [registry](../../../tests/lineage/simulation/progress122/packs.json) binds
132 source packs, 243,515 training rows and 1,158,235 physical choices.
The [schedule](../../../tests/lineage/simulation/progress122/schedule.json)
retains 477 masked operation decisions. The complete
[typed inventory](../../../tests/lineage/simulation/progress122/inventory.json)
retains all gaps. The compressed pattern table is byte-identical to the control.
Visible control contracts are counted separately from training. They supply
no new features, vocabulary entries or targets.

Each snapshot uses log1p counts from 638 training coordinates, padded with
zeros to 640 for the portable kernel. Unseen coordinates contribute zero.
A 24-unit tanh layer and a 72-output projection add 17,184 parameters.
The width follows the [earlier diagnostic](../remaining120/fit.py).
Only the last projection starts at zero. The first gradient reaches its
weights and bias. Once the projection moves, the hidden layer can learn.
The existing loss and optimizer train the full continuation. Counts are
cached on CPU as source-local uint16 matrices totaling 490,463,236 bytes.
The model archive contains the registered vocabulary and learned weights.
The browser computes observation counts from the current prefix each time.

The [CPU probe](../../../tests/lineage/simulation/progress122/probe.json)
reconstructed the first control epoch. It checked batch 0, the first pieces
batch at 9 and the first whole graph batch at 100. All 304 saved count
snapshots matched independent prefix truncation and JavaScript. Initial
operation and pointer logits were identical to the parent. At fixed supplied
actions, the nonzero test projection left pointer scores unchanged. The
frozen calibration loader checks every tensor and temporarily omits the
operation projection when it computes only supplied-action pointer scores.
The final archive retains all four learned tensors. The nonzero fixture used
the ordinary int8 exporter in memory. Across 21,888 logits, the largest
absolute difference between dequantized PyTorch and the browser WASM kernel
was 2.24e-8. This checks implementation parity on training prefixes only.

## Reproduction

Use the approved worker for registration, CPU probes, fitting and evaluation.
Run commands from the wireVM-webmeet root with the project Python environment.
The first command is a read-only smoke check. Registration writes only derived
count packs and lineage. Existing artifacts must agree byte for byte.

```bash
python -Bu tools/simulation/progress122/schedule.py --smoke
python -Bu tools/simulation/progress122/schedule.py
python -Bu tools/simulation/contrasts74/coverage.py progress122
node --test tools/simulation/progress122/runtime.test.mjs
```

For the original pre-integration source revisions, generate the guarded
overlays into **fresh** directories. Both scripts verify all input hashes
and print the before and after hashes. Use `--check` for an in-memory check.
Review and activate the resulting files in the corresponding source trees
only after confirming the pins. Skip generation on an already integrated tree.

```bash
python -B tools/simulation/progress122/stage.py "$NEW_VM_OVERLAY" .
python -B tools/simulation/progress122/browser.py "$NEW_DEMO_OVERLAY" ../nlu-demo
WIREVSS_REVIEW_ROOT="$NEW_DEMO_OVERLAY" node --test tools/simulation/progress122/browser.test.mjs
```

The CPU probe requires the active VM overlay. Its result path must be new.
The original archived result is linked above.

```bash
python -Bu tools/simulation/progress122/probe.py "$NEW_PROBE_JSON"
```

Use the existing [joint training job](../mass38/pworker/order74.md) with
`stage=progress122`. It verifies cache hashes, parent, schedule, physical
inputs and all three epoch orders. Review the cumulative export with
`tools/simulation/trunk59/audit.py progress122`. For the review site,
select `wireVSS` and `mass38-progress122-731` in the ordinary build.
The builder checks the model metadata, dimensions and source lineage
and copies just the hash-verified runtime module for this channel. Keep results
separate from the original paths100 recordings.

## What could flatter a result

A training prefix includes earlier supervised calls. A live run can miss a
lookup, reference the wrong address, publish no usable result or stop early.
Strong count correlations may reflect the authors' writing or the frequent
order of training calls. Run both models on identical open drawing panels.
Compare exact final boards, omitted and excess calls, missing nodes, wrong
names, directed links, repeated attempts and unwanted edits. Separate
single edits, already populated graphs and descriptions that need new nodes.
Report visible development results separately from any independent evaluation.
