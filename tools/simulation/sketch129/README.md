# Which graph references reach the policy?

This diagnostic reads [sketch127](../sketch127/README.md) training receipts,
including rejected turns and the original development fold. It measures
opportunity. It cannot score a learned editor or establish that the writer
expressed every assigned edge.

## Reproduce

Use the wireVM-webmeet root and the source revision pinned by each
sketch127 packet. Submit the following commands through the project worker.
The first check uses the isolated, previously collected packet 4.
It stays outside the production tally.

```sh
node --test tools/simulation/sketch129/evidence.test.mjs
node tools/simulation/sketch129/inspect.mjs runs/sketch129-first 4 1 5 probe-first
node tools/simulation/sketch129/report.mjs runs/sketch129-first runs/sketch129-first/pilot.json --partial
```

Run one job per lane, with LANE set to each integer from 0 through 4.

```sh
node tools/simulation/sketch129/inspect.mjs runs/sketch129 "$LANE" 5 96
```

A lane skips packets whose replay header is still absent. Repeat the same
command as more receipts arrive. Existing packets are checked byte for byte.
After the lanes settle, request a fresh snapshot or the complete report.

```sh
node tools/simulation/sketch129/report.mjs runs/sketch129 runs/sketch129/early.json --partial
node tools/simulation/sketch129/report.mjs runs/sketch129 runs/sketch129/complete.json
```

[receipts.mjs](receipts.mjs) checks the assigned family and original fold,
writer queue, dispatch claim, recorded provider answer, receipt, reader,
menu, implementation and both hashes of each raw packet. The new per-packet
headers bind these checks to the pinned boundary model, feature code and
observations. Part numbers are global. A final report requires all 96 packets.
Reports use new paths and never replace earlier snapshots. Aggregate rows by
writer, fold, acceptance, number of vertices, assigned register, casing and
topology. These groups overlap. A partial snapshot may have uneven coverage.

## Evidence

* **Reading.** The original soplang-nlu graph and source coordinates enter
  the live input4 projection unchanged. The editor has no trained weights.
  Only boundary92 runs a learned decision, using the original SOP structure.
  Every assigned name and edge remains in the denominator, including messages
  missing from a writer packet and rejected readings. Use `read` for the
  denominator of pointer and boundary measurements.
* **Names.** A legal current name has an exact `vm.value` wire inside the
  current input and passes the policy's `tool.draw-node.name` domain. A
  public value or a world reference cannot substitute for it. Name indices
  in the rows refer to the original plan order. A raw substring alone may
  be inside another word or inside a longer token. The `raw` histogram
  distinguishes exact, NFC and whitespace normalization, case folding,
  absent and missing-message results. These checks never supply pointers.
  `substringOnly` is uncertain. `assignedLiteralAbsent` means only that the
  assigned literal is missing even after normalization and case folding.
* **Parts.** Each projected group is observed on the same blank board so
  differences in current addresses come only from projection. The union
  counts each name once if any group exposes it. A common group must
  expose both assigned endpoints together. `separatedIntact` counts links
  with both available intact and in the union but never in a common group.
  `lostFromUnion` counts links losing an endpoint altogether. Direction
  of first exposure and zero-based group indices are kept per link.
* **Committed handles.** For each accepted original, replay exactly its
  already verified intact program. Check the original encoded start,
  every operation and argument position, STOP, the exact directed endpoint
  pair, final scene digest and focus. A witness records each earlier creation
  step and the physical `draw.node` address still legal at the later arrow.
  Unverified messages receive no execution. The projected groups receive
  no teacher calls. A real split policy would have to create a node, retain
  it and select it from its own state. The intact witness proves only that
  the original teacher program had these handles.
* **Potential alternatives.** Enumerate all contiguous spans inside a
  single SOP unit without crossing an internal boundary or symbol. Record
  widths and internal typed links where an exact span lacks an address.
  `costs` counts distinct additional values per input group at minimum
  width. `intactRecovery` and `unionRecovery` give counts by the smallest
  extra width covering a missing name or all missing graph names. Link
  recovery requires both names in the same group. Sum widths through a
  chosen value for a cumulative comparison. These are optimistic bounds.
  No candidate gets inserted, no domain changes and no new plan is run.

## What to try next

Compare the projected and intact options on the same complete messages
with learned decisions and actual effects. If many arrows are separated
but the endpoint handles are legal in the intact program, first measure
the learned selection of already published handles against a matched
control. Count reversed endpoints, missing or reused names, unintended
edits and the final board after model mistakes. If missing spans dominate
instead, compare a generic additional SOP span representation with the
current one. Always report the added candidate count and the cost in
addresses. The model must choose every action, name and reference.
