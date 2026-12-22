# interrupted39

This offline supplement pairs an admitted profile reply with an intervening node creation. It uses earlier training records only. The data repository contains the [assignment manifest](../../../../sop-llm-dataset/datasets/common/simulation/batches/interrupted39/manifest.json). The [audit directory](../../../tests/lineage/simulation/interrupted39/) holds one compressed receipt per attempt and the aggregate counts.

Each conversation starts on a blank board. The shared conversationPlans38 suite executes the original opener and obtains its tool question. It executes the assigned donor's single-node request before the visitor's original answer. It preserves all authored calls and SOP readings, checks the actual tool responses and response syntax against their sources, requires unchanged profile state through the drawing, and checks the original answer's status, score, basis and follow-up. The final utterance sees one object, one open question and four history segments in user, assistant, user, assistant order. Only the final utterance contributes labeled decisions and STOP.

This covers the ordinary opener and a simple interruption. The visible interruption benchmark instead starts with a question supplied by the fixture on a larger prepared board. Label fidelity checks establish executor consistency. They do not establish that two separately authored excerpts sound coherent together or that the assigned score is psychologically valid.

## Reproduction

The scripts expect the three active sibling repositories and the original reader assets. Run from wireVM-webmeet. Assignment and receipt verification use Python's standard library and do not call a model.

```sh
python3 -B tools/simulation/interrupted39/assign.py
python3 -B tools/simulation/interrupted39/audit.py
```

If the three original packed input4 traces are available locally, add `--parents runs` to the audit command to check the exact assignment order, input digests and action labels against the mass38 pairs receipt.

Run the following commands in a CPU pworker job with the project Python environment. Use a fresh directory. Each worker handles whole conversations. Outputs merge in original infer, neutral and refusal order, excluding failed rows from the pack while retaining the failures in the receipts.

```sh
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
out=/dev/shm/interrupted39-rebuild
python -Bu tools/simulation/interrupted39/replay.py "$out" 3
python -Bu tools/simulation/interrupted39/pack.py "$out"
python -Bu tools/simulation/interrupted39/audit.py --verify "$out"
```

The output prefix is `input4`. The packer uses the shared encoder and verifies each serialized argument address, the linked question axis, operation sequence and dimensions before checking the saved compressed tensors byte for byte after loading. No weights are fitted or used to choose actions.
