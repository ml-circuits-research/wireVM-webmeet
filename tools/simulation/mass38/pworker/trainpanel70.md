# Free reproduction on fixed training turns
Test one archived VSS policy on the saved pre-turn state. No teacher forcing.
## parameters
```json
{"project":{"type":"path"},"mode":{"type":"enum:wireVSS|toolVSS"},"stage":{"type":"enum:trunk59|align66|compose71|plain72|prefix73"},"cohort":{"type":"enum:trunk59|compose71"},"option":{"type":"enum:live|partial|packed"},"part":{"type":"int"},"parts":{"type":"int"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
node wireVM-webmeet/tools/simulation/train70/measure.mjs ${mode} ${stage} ${cohort} ${option} ${part} ${parts}
```
## resources
```json
{"mode":"cpu","memGiB":3,"stallTimeoutMs":2400000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"driver":"wireVM-webmeet/tools/simulation/train70/measure.mjs","state":"wireVM-webmeet/tools/simulation/train70/state.mjs","executor":"wireVM-webmeet/wireVMTools/common/inference.mjs"}
```
