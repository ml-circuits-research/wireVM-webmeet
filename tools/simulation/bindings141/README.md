# Directed arrow supervision

This CPU audit reads the registered paths100 training packs, their original
gold decisions and the numeric [spans132](../spans132) sidecars. The five
sketch127 additions are optional. No reader, policy, evaluation examples or
visitor text are loaded. Training code may consume these arrays as **loss
targets only**. Never provide them to the policy or its runtime features.

## What can be labeled

| Physical cohort | Rows | Drawn arrows | Unique pair with both spans | Repeated mention on either end |
|---|---:|---:|---:|---:|
| Earlier sources in paths100 | 223,984 | 54,875 | 46,200 | 6,745 |
| paths100 whole | 7,412 | 13,146 | 13,146 | 11,060 |
| paths100 pieces | 12,119 | 10,698 | 10,698 | 344 |
| **paths100 total** | **243,515** | **78,719** | **70,044** | **18,149** |
| Additional sketch127 | 6,731 | 20,754 | 20,754 | 15,377 |

All 78,719 paths100 arrow effects agreed with the ordered gold arguments.
75,595 had a unique address pair. Among those, 5,551 lacked source order.
A further 3,106 had ambiguous bindings and 18 had no binding. The raw loss
flags overlap, while `primary` counts each arrow once. These are physical
training labels. A whole request and its pieces can describe the same goal.

[Extraction](labels.py) checks the actual tool wire, typed arguments, changed
result, revision and new edge view. It joins endpoint handles to earlier
successful unguessed single-node lookups, published creation titles and
uniquely owned labels on the visible board. Literal equality uses both the
32-bit value hash and learned bucket. Collisions remain possible. Distinct
aliases remain ambiguous. Repeated intervals for one address stay together.
No later lookup can repair a missing earlier link. Only an offered current
literal with SOP support, coordinates and active supervision can train.

## Reproduction

Run from wireVM-webmeet with the original physical packs and
`runs/spans132/a` available. Dispatch six CPU workers through pworker,
replacing `I` with 0 through 5. Collect after all six complete.

```sh
PYTHONPATH=tools/simulation python -Bu tools/simulation/bindings141/audit.py a I 6 --sketch
PYTHONPATH=tools/simulation python -Bu tools/simulation/bindings141/audit.py a collect 6 --sketch
python -B -m unittest discover -s tools/simulation/bindings141 -p 'test*.py'
```

For paths100 alone, use a fresh tag and omit `--sketch` on every command.
The signed inputs and outputs are in `runs/bindings141/a/manifest.json`
with SHA-256 `0976316ccaf8a22d63177059916c19fd022dc541f6984b6f83795f9fc475ecc6`.
Each physical key retains `proof.jsonl.gz` with provenance, alternatives and
intervals for rows containing insertions, and `relations.npz` for every row.
[Collection](audit.py) reopens every pack and [verifies](index.py) every
suffix against its initial targets and original decision offsets.

## Reading a prefix

All indices are zero-based. Addresses include the public prefix.
`steps[i]:steps[i+1]` indexes the original gold table for row `i`.
`markers[d]` is its local choose position. `initial_ptr` slices per-row
`initial` triples of source, destination and absolute gold decision index.

```python
lo, hi = cache['offsets'][d:d+2]
positive = cache['pairs'][lo:hi]
when = cache['drawn'][lo:hi]
assert (when >= d).all()
allow_negatives = bool(cache['safe_negative'][d])
```

An arrow remains positive through its own decision. Preserve positives even
when `unknown[d]` counts unscorable arrows or `other[d]` counts insertions by
another operation. In paths100, 909 prefixes have both known and unknown
targets. Skip negative loss there and wherever `safe_negative` is false.
Also skip it if the adapter removes a positive candidate. Preserve
`active`, `opmask` and the original row weights.

## What might flatter the result

Among 61,654 scorable paths100 arrows with a confirmed lookup for each end,
the latest source lookup always preceded the latest destination lookup.
The two calls need not be adjacent. Report the initial decision separately.
In 7,610 whole arrows, different occurrence choices allow both mention
orders. An address pair proves neither a specific occurrence nor whether a
visitor would approve the drawing.
