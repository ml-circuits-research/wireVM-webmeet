# prefix73
Replay the plain72 joint fit from align66 with causal access to already chosen arguments. Verify each batch against the control. No profile calibration.
## parameters
```json
{"project":{"type":"path"},"mode":{"type":"enum:wireVSS"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/mass38/train.py ${mode} prefix73
```
## resources
```json
{"mode":"exclusive","memGiB":25,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}"}
```
## inputs
```json
{"model":"wireVM-webmeet/models/common/training/policy.py","baseline":"wireVM-webmeet/models/wireVSS/weights/candidates/mass38/wireVSS-mass38-plain72-731.json","fit":"wireVM-webmeet/tools/simulation/mass38/train.py","encoder":"wireVM-webmeet/tools/simulation/fit31/encode.mjs","menu":"wireVM-webmeet/wireVMTools/profiling/sequence.mjs","corpus":"wireVM-webmeet/tests/lineage/simulation/compose71/schedule.json","allocation":"wireVM-webmeet/models/splits.json"}
```
