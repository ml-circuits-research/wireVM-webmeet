# relabel54
Continue from lookup on mechanically relabelled references, the existing lookup plans and the live interview pack. Submit from the workspace root via pworker. Supply toolVSS or wireVSS as the mode. No development or sealed input is used in training.
## parameters
```json
{"project":{"type":"path"},"mode":{"type":"enum:wireVSS|toolVSS"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/mass38/train.py ${mode} relabel54
```
## resources
```json
{"mode":"shared","memGiB":21,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"fit":"wireVM-webmeet/tools/simulation/mass38/train.py","encoder":"wireVM-webmeet/tools/simulation/fit31/encode.mjs","menu":"wireVM-webmeet/wireVMTools/profiling/sequence.mjs","corpus":"wireVM-webmeet/tests/lineage/simulation/relabel54/schedule.json","allocation":"wireVM-webmeet/models/splits.json"}
```
