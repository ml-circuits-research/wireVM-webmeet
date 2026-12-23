# Distinguishing unseen graph links

The linked VSS encoder derives a code from a wire type, slot name, reference
kind and occurrence index. The archive orders those codes. The first pair
of message vectors belongs to the shared fallback for any code absent from
the archive. For example, positions zero and one of `draw.layout.order`
have distinct SOP codes, but order74 uses the same fallback for both.
The wire bundles and other positional information are still available.

This experiment changes one thing. Keep the original table order, append
each newly observed training code once in unsigned ascending order and
initialize each direction by copying the corresponding shared vector.
Each copy can then learn independently. Unseen codes at inference continue
to use the original shared pair.

## Reproducible checks

Run at the repository root through pworker on CPU. Outputs are exclusive.
The registry and the offline tests read the existing training packs. Only
`probe.py` runs a model. It never writes model parameters.

```sh
export OPENBLAS_NUM_THREADS=1
PYTHON="$HOME/nlp-venv/bin/python"
R=tools/simulation/roles103
"$PYTHON" -B "$R/registry.py" build pairs96 runs/roles103/pairs96.json
"$PYTHON" -B "$R/registry.py" verify runs/roles103/pairs96.json
"$PYTHON" -B "$R/test_registry.py" -v
node "$R/parity.mjs" runs/roles103/pairs96.json
"$PYTHON" -B "$R/probe.py" runs/roles103/pairs96.json runs/roles103/probe.json
```

`build` accepts another physical training schedule name, `--mode` and
`--parent`. It requires that schedule's exact parent digest and ordered
physical `input4` packs. Each pack must be training-only. An additional
in-memory projection must be accounted for separately or materialized
before building a registry. Never infer a role from an evaluation pack.

For each row, use the union of prefixes visible to a graded decision.
The operation mask and argument supervision are distinct in `fit.loss`.
An operation-masked decision with a graded argument still contributes.
Zero-mass rows, later unavailable outputs and unused dictionary entries
cannot introduce roles. Catalog symbols are counted for active rows.
Each link is counted once per row at its widest graded prefix. The
separate `initially` count covers only the first decision's input.

## Observed training coverage

The inspected source is
`tests/lineage/simulation/pairs96/schedule.json`, with parent
`runs/mass38/wireVSS-mass38-order74-731.zip` at
`8220e1b6ab3a43d53ee602a001b4609b36d30a99a1806f6cdaef1dc7b6671048`.
The registry receipt
`runs/roles103/pairs96.json` has SHA-256
`9e29566b8705cd2afbe1b78eea651a69aaa826dda8bde57f8a7d116d54e1dd69`.

| Measured property | Count |
| --- | ---: |
| Training requests in 122 packs | 223,984 |
| Graded decisions including argument-only supervision | 1,063,172 |
| Requests with a new role visible at the first decision | 186,036 |
| Requests with a new role visible at any graded decision | 186,492 |
| Parent roles | 382 |
| Additional training roles | 117 |
| Final roles | 499 |
| Added parameters, 117 pairs of 192 entries | 44,928 |

The companion `quantity100/roles.py` identifies 1,630,199 live layout
order references on 185,137 initial boards. The affected ordinals range
from zero to nineteen. Exposure counts do not establish the cause of a
particular drawing error.

## Matched in-memory gradient check

The raw receipt `runs/roles103/probe.json` has SHA-256
`5e2441694a23f65fdf85366f8fe76045c5e7a7e28206966cabc496a6798d6e3c`.
The selection rebuilds the exact historical epoch-zero ordering and
checks its checksum. It picks the first full drawing batch with at least
two new role codes on an initial board. For pairs96 this is batch index
4 in `mass38/contrasts96-4`. The row numbers, input digests and operation
counts are in the receipt. These are seen training examples.

On the order74 wireVSS parent prepared for the same joint continuation,
all 8,369 graph endpoints and all labels matched. The role IDs changed on
290 links. Browser propagation on exact synthetic values matched for the
whole role list, a truly unknown code and all 107 links of an actual
prefix. Python compared the control and expanded policy's full
teacher-forced operation and argument tensors. Logits and loss matched
exactly at update zero.

One AdamW step at the original learning rate, with decay disabled and
only appended rows unfrozen, moved both directions of the seven layout
roles present. The sum of their gradients and the remaining shared gradient
differed from the historical shared gradient by at most 5.22e-8. Loss
fell from 1.0185963 to 1.0179416. Correct operation choices remained
63/70, correct argument pointers 68/79 and exact steps 55/70. These
measurements establish an independent gradient path. Teacher forcing,
one selected training batch and measuring on the same rows after the
update can all flatter the result. Only an autonomous comparison on
unchanged evaluation cases can demonstrate a gain in drawing.

## Minimal fit integration

1. Register a separate drawing study whose control is `pairs96`. Reuse
   its source order, rows, scales, parent, reader, masks, action menu and
   coverage inventory. Pin the new schedule and the registry byte digest.
   Keep the three historical epoch hashes in
   `runs/pairs96/wireVSS-mass38-pairs96-731-joint.json` as assertions.
2. In `mass38/train.py`, after verifying specs and before constructing
   any Batches, call `doc=roles103.expand.registry(path,sha,specs)` and
   `info,state=roles103.expand.inherit(doc,info,state,f.digest(parent))`.
   The existing continuation loader maps local codes according to the
   enlarged ordered list. Add `params['graphRoles']=roles103.expand.binding(doc)`
   to the joint receipt. The canonical object digest in this binding
   excludes the newline in the byte digest of the registry file.
3. The existing score calibration preserves the original joint receipt
   and the archive's role list. In `trunk59/export.py`, handle the new
   study kind separately from contrast and position packs, and call
   `roles103.expand.verify_export(doc,info)` on the final manifest.
4. Keep the existing JS evaluation path and graph propagation. The JS
   policy maps each code to its one-based position in the archive list.
   No new runtime routing, score-dependent fallback, evaluation vocabulary
   or drawing-specific parameter rule is needed.
