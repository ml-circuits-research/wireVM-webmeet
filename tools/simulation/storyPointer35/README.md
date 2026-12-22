# Object arguments in construction stories

[Study and gate](../../../tests/lineage/simulation/storyPointer35/) · [Shared story preparation](../stories35/) · [Linked features](../roles32/fit_roles.py)

The projection uses the frozen original input 4 policy scores and the complete typed address domain present just before each action. A node returned by a preceding operation is eligible immediately. The JavaScript type catalog defines which addresses refer to a diagram object. The raw scene at the start of the turn is insufficient for this purpose. Typed alternatives include candidates the executor could reject at a later validation step. One such case is the same node at both ends of an arrow.

## Reading the coverage records

Each phase stores a class table, one situation per training request, one address record per object slot, two lists of zero-based slot indices, a pool digest and the audit. Each repeated index means another training occurrence of the entire indicated group, including its own prior scene, syntax, labels and alternative addresses. `good` is the selected address. `peers` lists every other typed address, `kinds` lists the type codes in increasing address order including the selected address, and `new` contains addresses emitted earlier in this program. Singletons remain visible in the ledger and contribute no pairwise comparisons.

The compact direction report lists both marginal and position-specific rows plus the joint source and destination table. Position numbers in the report start at one. Slot indices and prior-argument indices in the raw data start at zero. The compressed JSON tables contain every operation, public constant and position count, together with conditional counts for each typed situation. Public constants follow the recorded catalog order. All their target counts are zero because this study supervises object addresses only. The whole-policy audit covers the full set of tool calls. Conditional counts use scheduled slot occurrences as their denominator, so repeated control labels increase the corresponding counts. The `canChoose` and `canAvoid` columns check the typed alternatives and the prohibition of a self-loop. They do not prove that every alternative would commit a valid scene. The mandatory gate concerns prior-object reuse and switching. Other imbalances are reported and limit generalization.

## Reproduction

Run each payload from wireVM-webmeet through pworker in a fresh checkout. The shared story preparation must first create the corresponding input 4 pack. Keep the original audit when preparing the supplement.

```bash
bash tools/simulation/storyPointer35/run.sh prepare original
bash tools/simulation/storyPointer35/run.sh coverage original
node tools/simulation/storyPointer35/verify.mjs wireVSS original
POINTER35_PHASE=original python3 -B tools/simulation/storyPointer35/store.py --check
bash tools/simulation/storyPointer35/run.sh prepare scene
bash tools/simulation/storyPointer35/run.sh coverage scene
```

The two fits require a passing shared story gate and a passing augmented slot gate for the same source digest. Both treatment labels are scored from the same initial policy. The JavaScript verifier replays the committed exchanges and checks every supervised address against the policy and every sampled projection difference against Python. These are numerical parity checks under labelled prefixes. Independent evaluation of the actual policies belongs to stories35.

```bash
bash tools/simulation/storyPointer35/run.sh toolVSS
bash tools/simulation/storyPointer35/run.sh wireVSS
python3 -B tools/simulation/storyPointer35/store.py --check
```

Given archived model recipes, run `restore.py toolVSS` or `restore.py wireVSS` in the recorded training environment to recreate both matching archives. It checks the original weight digest, learned tensor and reconstructed archive checksum.

## Projection ambiguity

After preparing each admission, run `POINTER35_PHASE=original python3 -B tools/simulation/storyPointer35/ambiguity.py` or its `scene` counterpart before storing the records. This is a post-hoc diagnosis on training labels only. The program compares legal endpoint pairs within one request, leaving out a destination equal to its already selected source. It groups the ascending address pair by request, operation, slot, prior-call presence and the differences of current and previous argument membership. All remaining features of the additive score are fixed for this comparison. Both preferences inside one group cannot be satisfied by that term alone. The two potential extensions retain the grouped key and append either fixed-width prior argument membership differences or cumulative per-slot count differences. A separated key gives no guarantee that the shared coefficients can learn it.

For the unaltered input 4 parents, the training script also records the permitted interval for each additive correction. With pair a,b the original neural scores give the threshold score(b) minus score(a). Favoring a needs a correction greater than that threshold. Favoring b needs a smaller correction. The maximum lower threshold and minimum upper threshold are the interval endpoints in the same group order as the ambiguity file. A lower threshold above the upper excludes simultaneous satisfaction under these numerical training scores. Treat equal thresholds separately. This argument does not constrain continued backbones or different projections.
