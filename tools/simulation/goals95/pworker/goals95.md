# Learned SOP roles for wireVSS boundary decisions
Family-disjoint internal comparison, structure and all string slots, no editor actions. CPU via PyTorch.
## parameters
```json
{"project":{"type":"path"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/goals95/train.py
```
## resources
```json
{"mode":"cpu","memGiB":5,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"control":"wireVM-webmeet/tests/lineage/simulation/boundary92/fit.json","fit":"wireVM-webmeet/tools/simulation/goals95/train.py","selection":"wireVM-webmeet/tools/simulation/goals95/README.md","screen":"wireVM-webmeet/tests/lineage/simulation/goals95/inputs.json","features":"wireVM-webmeet/tools/simulation/goals95/features.mjs","matrix":"wireVM-webmeet/runs/goals95/rows.jsonl.gz"}
```
