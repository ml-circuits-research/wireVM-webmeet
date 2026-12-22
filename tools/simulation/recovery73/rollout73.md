# Collect actual rejected prefixes from training-only states
Run the archived wireVSS policy without target access on a single writer's verified training partition.
## parameters
```json
{"project":{"type":"path"},"writer":{"type":"enum:opus|sonnet|haiku|sol|terra|luna"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
node wireVM-webmeet/tools/simulation/recovery73/collect.mjs ${writer} /dev/shm/relabel57/recovery73/rollouts
```
## resources
```json
{"mode":"cpu","memGiB":3,"stallTimeoutMs":3600000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"driver":"wireVM-webmeet/tools/simulation/recovery73/collect.mjs","schedule":"wireVM-webmeet/tests/lineage/simulation/compose71/schedule.json","model":"wireVM-webmeet/models/wireVSS/weights/candidates/mass38/wireVSS-mass38-plain72-731.zip","executor":"wireVM-webmeet/wireVMTools/common/inference.mjs"}
```
