# panel71
Run a single cached browser policy evaluation on CPU. Use one of the frozen development panels. No sealed data in the worker.
## parameters
```json
{"project":{"type":"path"},"mode":{"type":"enum:wireVSS|toolVSS"},"suite":{"type":"enum:cases|transfer|diagram|knowledge|replies"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
bash wireVM-webmeet/tools/simulation/trunk59/panel.sh ${mode} ${suite} compose71
```
## resources
```json
{"mode":"cpu","memGiB":4,"stallTimeoutMs":1800000,"priority":"normal","cwd":"${project}","launcher":false}
```
## inputs
```json
{"driver":"wireVM-webmeet/tools/simulation/trunk59/panel.sh","lookup":"wireVM-webmeet/tools/simulation/lookup41/evaluate.mjs","controls":"nlu-demo/benchmarks/webmeet/scripts/context/exchanges/panel.mjs","profile":"nlu-demo/benchmarks/webmeet/scripts/context/mass38/replies41/run.mjs"}
```
