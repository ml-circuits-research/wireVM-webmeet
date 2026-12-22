# align66
Continue from trunk59 with consistent argument options in all lookup packs. Fit the two score slots on those same weights. Only the final archive can be evaluated as a candidate. Submit from the workspace root via pworker. Supply toolVSS or wireVSS as the mode. No development or sealed input is used in training.
## parameters
```json
{"profile":{"type":"path"},"project":{"type":"path"},"mode":{"type":"enum:wireVSS|toolVSS"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/mass38/train.py ${mode} align66
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/lookup41/profile_refit.py ${profile} runs/align66/${mode}-mass38-align66-731-joint.zip runs/mass38/${mode}-mass38-align66-731.zip
```
## resources
```json
{"mode":"exclusive","memGiB":25,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}"}
```
## inputs
```json
{"refit":"wireVM-webmeet/tools/simulation/lookup41/profile_refit.py","fit":"wireVM-webmeet/tools/simulation/mass38/train.py","encoder":"wireVM-webmeet/tools/simulation/fit31/encode.mjs","menu":"wireVM-webmeet/wireVMTools/profiling/sequence.mjs","corpus":"wireVM-webmeet/tests/lineage/simulation/align66/schedule.json","allocation":"wireVM-webmeet/models/splits.json"}
```
