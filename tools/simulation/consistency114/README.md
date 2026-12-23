# Paired training views for wireVSS

This is a training-only companion to the fixed `repair112` schedule. Each accepted row retains one full input4 example. Its optional second view starts with the same board and focus, and contains the exact final part of the writer's message. The author supplied the boundary before the original replay. This directory adds no examples to the schedule, reader to the browser, policy choice, or training loss.

## Admission and controls

[Preparation](prepare.py) starts with the five training packs and their actual row indices. It verifies the original labels, trace, family, exclusions, and program identity. Only those indices are decoded in the mixed plan and author archives. A separate process supplies [visible-message exclusion hashes](../repair112/exclusions.py) in `runs/consistency114/exclusions.json`. That lock covers the visible public requests and the diagnostic whole, stripped and aside forms. The companion receives only hashes. It has no access to sealed cases.

The frozen source has 8,776 edits and 368 remarks. Of these, 5,623 edits and 188 remarks qualify for paired replay. The input index keeps 3,151 unassigned controls, 59 missing delimiters, 52 anchor mismatches, 50 repeated formulations and 21 exclusion matches. A rejected view has no extra target. Every original remains in place.

[Replay](replay.mjs) uses the same rVSS version, SOP projection, typed executor and committed replies as rectangle108. The writer delimiter is absent from both readings. Verify identical call sequences, board effects, focus, reply syntax, argument legality and STOP with the original typed plan. Teacher forcing here verifies labels. It does not measure autonomous drawing.

[Address transport](alignment.mjs) matches catalog entries by type and index, board objects by type, ID and position, and results by type, ID and position in the executed prefix. Current literal matches require the same handle and exact occurrences in the independently read SOP suffix. The receipt records words shared with the aside. An ambiguous supervised occurrence disqualifies the pair. Unmatched alternatives stay in their respective legal domains. [Packing](pack.py) independently reconstructs each domain from the original and bare input4 tensors. It rejects a missing or repeated position, a changed type, a changed target, a broken prefix or a mismatched STOP.

## Reproduction

Use pworker from the wireVM-webmeet root with the frozen exclusions in place. Choose a fresh alphanumeric run name. The pilot is packet zero of the full replay. Resuming verifies existing receipts without running them again.

```sh
set -e
py="$HOME/nlp-venv/bin/python"
src=tools/simulation/consistency114
node --test "$src/alignment.test.mjs"
"$py" -B "$src/test_adapter.py"
"$py" -B "$src/prepare.py" a
node "$src/replay.mjs" a 0 1 1
node "$src/replay.mjs" a 0 1
"$py" -B "$src/pack.py" a
"$py" -B "$src/check.py" a
```

Parallel replay takes `tag first stride [stop]` over the original 120 packet numbers. For parallel packing, run `pack.py a --group i` for each index from 0 through 4, then `pack.py a --collect`. The [CPU check](check.py) exercises all groups from the first training pass with uniform legal distributions and no model weights.

All run files stay under `runs/consistency114/<tag>/`. The two indexes retain admission and replay outcomes. The replay folder preserves packets, shared occurrence coordinates and failed comparisons. Each pack contains input4 tensors, an address table, an index and checksums. The final `packs.json` signs the five companion packs. Pin its digest and the adapter code in any future study. The control stays unchanged.

## Minibatch use

```python
from consistency114.adapter import load, aligned_probabilities

reader = load('a', source, f.data, origin)
pair = reader.select(ids, batch[-1]) if reader is not None else None
```

Use the control's own loader and role mapping. `select` returns `None` when a full minibatch contains no pairs. The optional labels argument checks the pairing against the original batch. Omit it after the audit to avoid synchronizing the GPU. Feed `pair['batch']` through the same wireVSS policy with teacher forcing and without gradients. The complete view remains the ordinary supervised batch.

- `pair['full']` maps each flattened bare decision to the original decision index **within this minibatch**. It includes STOP. `sourceRows` and `bareRows` give the respective pack row indices. `edits` is false for every decision of a remark. Treat remarks as operation and STOP controls.
- `a = pair['slots']` provides matching addresses as parallel tensors `decision`, `slot`, `bare`, `full`, `gold`, `shared`, `complete`. The decision index is on the bare side. `bareOnly` and `fullOnly` contain triples of decision, slot and address.
- `aligned_probabilities(pair, bare_logits)` produces detached `weights` per match and per-slot `legal`, `correct`, `complete` and `retained`. The winning teacher address and retained mass use the complete bare domain. Only the returned weights are normalized over the mapped candidates. For exact transfer require a complete mapping. To avoid copying a wrong prediction, inspect `correct` first. Normalize student scores over **every** legal full address before gathering `[pair['full'][a['decision']], a['slot'], a['full']]`. Never use the map as a runtime mask.

## Limits

The asides precede single edits and were written to avoid board names. Exact SOP or effect matching cannot certify what a visitor meant. The teacher sees verified previous choices, while the live policy can select a wrong earlier tool or argument. Check whether the short view offers information beyond an already confident label before spending a fit. Report held-family full-message gains and losses, useful first sentences, observations, unwanted edits and free-running multi-step boards separately.
