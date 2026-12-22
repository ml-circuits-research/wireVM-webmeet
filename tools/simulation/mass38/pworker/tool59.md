# tool59
Continue from relabel54 on the corrected joint corpus. Fit the two score slots on those same weights. Only the final archive can be evaluated as a candidate. Submit from the workspace root via pworker. The toolVSS parent peaked at 12.62 GiB. This job includes the score fit as a separate process. No development or sealed input is used in training.
## parameters
```json
{"profile":{"type":"path"},"project":{"type":"path"},"mode":{"type":"enum:toolVSS"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/mass38/train.py ${mode} trunk59
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/lookup41/profile_refit.py ${profile} runs/trunk59/${mode}-mass38-trunk59-731-joint.zip runs/mass38/${mode}-mass38-trunk59-731.zip
```
## resources
```json
{"mode":"shared","memGiB":20,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"refit":"wireVM-webmeet/tools/simulation/lookup41/profile_refit.py","fit":"wireVM-webmeet/tools/simulation/mass38/train.py","encoder":"wireVM-webmeet/tools/simulation/fit31/encode.mjs","menu":"wireVM-webmeet/wireVMTools/profiling/sequence.mjs","corpus":"wireVM-webmeet/tests/lineage/simulation/trunk59/schedule.json","allocation":"wireVM-webmeet/models/splits.json"}
```
