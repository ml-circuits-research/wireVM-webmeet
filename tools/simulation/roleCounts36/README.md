# Learned use counts per argument slot

[Registered comparison](../../../tests/lineage/simulation/roleCounts36/) · [Same training prefixes](../storyPointer35/) · [Earlier runtime regression](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/results/context/roleCounts36/compatibility.json)

For a given candidate address, the additional numeric coordinates are `(0, 3 + slot)`. The value is the number of times earlier completed actions used that address at the indicated argument index inside this request. Shared coefficients and coefficients local to the predicted operation and slot are learned together. The address need not have existed at the beginning of the request. The runtime accumulates the selected indices of all operations and discards this memory at the next request.

The count ledger stores one row per recorded object slot, in [the original order](../../../tests/lineage/simulation/storyPointer35/slots.jsonl). Each row starts with the labelled address followed by its typed competitors. Every vector follows the full menu width. Repeated use of a single address in the same slot more than once before scoring is absent in the admitted pool. Interpreting counts above one is an extrapolation. The independent runtime test checks the arithmetic on repeated uses. That test supplies no evidence for behavior learned beyond these training examples.

## Reproduction

Prepare and check the [storyPointer35](../storyPointer35/) full allocation, including both admission gates. Submit each payload from wireVM-webmeet through pworker. In a fresh environment, retain the complete shared story arrays and the recorded training toolchain.

```bash
python3 -B tools/simulation/roleCounts36/signals.py
python3 -B tools/simulation/roleCounts36/signals.py --check
bash tools/simulation/roleCounts36/run.sh toolVSS
bash tools/simulation/roleCounts36/run.sh wireVSS
python3 -B tools/simulation/roleCounts36/store.py --check
```

The gate verifies both signs of count differences for each active earlier slot. The shared gate also checks both prior-object directions at every registered position. Both fits use exactly the full original supervised order. Verify the same source digest, pack, slot order, initial training loss and original margins ranked correctly. The JavaScript verifier checks every slot against the emitted state, counts against the complete earlier argument lists and sampled projection gaps against Python.

Rebuild one candidate directly from its compact JSON using `python3 -B tools/simulation/roleCounts36/count_archive.py toolVSS` or the corresponding wireVSS command. The full parent bytes are stored once in the exchange archive. For earlier archive compatibility, submit the two `nlu-demo/benchmarks/webmeet/scripts/context/roleCounts36/compatibility.sh` payloads from the workspace root, one per architecture. These compare the entire old trace byte for byte with the earlier committed results.
