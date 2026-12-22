# profile43

Fit only the learned contribution of the current reply to the two score slots on the frozen lookup candidate. Use the verified training packs from lookup41/profile-refit.md. Run once for each mode from the workspace root.

## parameters
```json
{"project":{"type":"path"},"mode":{"type":"enum:wireVSS|toolVSS"}}
```

## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
mkdir -p runs/profile43
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/lookup41/profile_refit.py /dev/shm/profile43 runs/mass38/${mode}-mass38-lookup-731.zip runs/profile43/${mode}-profile43-lookup-731.zip
```

## resources
```json
{"mode":"shared","memGiB":8,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```

## inputs
```json
{"fit":"wireVM-webmeet/tools/simulation/lookup41/profile_refit.py","prepared":"wireVM-webmeet/tests/lineage/simulation/lookup41/profile-prepared.json","menu":"wireVM-webmeet/wireVMTools/profiling/sequence.mjs","coverage":"wireVM-webmeet/tests/lineage/simulation/lookup41/schedule.json","allocation":"wireVM-webmeet/models/splits.json"}
```
