# Estimate on earlier policy scores and transfer the coefficients

[Training design](../../../tests/lineage/simulation/transfer32/) · [Evaluation](https://github.com/ml-circuits-research/nlu-demo/tree/main/benchmarks/webmeet/scripts/context/transfer32/)

The trainer uses [roles32](../roles32/) inputs and its exact typed argument labels. The slot trace is restricted to row and action IDs, operation and slot indices, correct and competing candidate addresses, and earlier argument addresses. The only training logits come from the original exchange archive. Each deterministic fit is used on that archive and on the three web31 backward continuations.

From wireVM-webmeet, prepare the roles32 arrays and restore the web31 input 1 backward archives in a clean evaluation worktree. Submit each training payload through pworker in the recorded environment.

```bash
for mode in wireVSS toolVSS
do
  for tranche in base expanded
  do
    bash tools/simulation/transfer32/run.sh "$mode" "$tranche"
  done
done
python3 -B tools/simulation/transfer32/archive.py --check
```

The assembler also supports reconstruction directly from the recorded tensor recipes after restoring the web31 archive files. Use a new worktree with a fresh output folder.

```bash
python3 -B tools/simulation/transfer32/attach.py runs/transfer32 \
  models/{wireVSS,toolVSS}/weights/candidates/transfer32/*.json
cp tests/lineage/simulation/transfer32/*.parity.json runs/transfer32/
```

Each recipe's `binding` object holds coordinates and little-endian float32 tensor bytes. The Linked recipes also require the archive's `argumentOrder` field set to `linked`. The All recipes use the existing independent projection. Transferred recipes refer to their exact fitted tensor, label trace and continued policy by digest.
