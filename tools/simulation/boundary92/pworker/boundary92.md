# Explicit SOP boundary model for wireVSS
Family-disjoint internal comparison, structure only, no editor actions. CPU via PyTorch.
## parameters
```json
{"project":{"type":"path"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/boundary92/train.py
```
## resources
```json
{"mode":"cpu","memGiB":5,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"fit":"wireVM-webmeet/tools/simulation/boundary92/train.py","selection":"wireVM-webmeet/tools/simulation/boundary92/README.md","screen":"wireVM-webmeet/tests/lineage/simulation/boundary92/inputs.json","features":"wireVM-webmeet/tools/simulation/boundary92/features.mjs","matrix":"wireVM-webmeet/runs/boundary92/rows.jsonl.gz"}
```
