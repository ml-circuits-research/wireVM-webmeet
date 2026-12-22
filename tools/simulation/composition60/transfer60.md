# Independent board transfer
Use the joint policy on all 1,554 held boards of a single author, including failed labelling attempts.
## parameters
```json
{"project":{"type":"path"},"mode":{"type":"enum:wireVSS|toolVSS"},"stage":{"type":"enum:align66|compose71"},"writer":{"type":"enum:opus|sonnet|haiku|sol|terra|luna"},"execution":{"type":"enum:atomic|partial"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
node wireVM-webmeet/tools/simulation/composition60/evaluate.mjs ${mode} ${stage} ${writer} ${execution}
```
## resources
```json
{"mode":"cpu","memGiB":3,"stallTimeoutMs":3600000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"driver":"wireVM-webmeet/tools/simulation/composition60/evaluate.mjs","manifest":"sop-llm-dataset/datasets/common/simulation/batches/composition60/coverage.json","executor":"wireVM-webmeet/wireVMTools/common/inference.mjs"}
```
