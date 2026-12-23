# Full menu wireVSS with learned argument prefixes
The schedule pins the approved predecessor, full menu and training rows. The cumulative runs inherit the learned argument prefix and refit the score slots on the joint weights.
## parameters
```json
{"profile":{"type":"path"},"project":{"type":"path"},"stage":{"type":"enum:base77|reading77|order74|segments81|intents85|opening86|blend86|endpoints91|units91|targets94|pairs96|position98|whole99|clauses99|paths100|combined100|long102|roles103|lexical104|suffix105|count104|rectangle108|stack108|repair112|graphs112"}}
```
## command
```bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
cd wireVM-webmeet
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/mass38/train.py wireVSS ${stage}
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/lookup41/profile_refit.py ${profile} runs/${stage}/wireVSS-mass38-${stage}-731-joint.zip runs/mass38/wireVSS-mass38-${stage}-731.zip
```
## resources
```json
{"mode":"exclusive","memGiB":25,"stallTimeoutMs":3000000,"priority":"normal","cwd":"${project}"}
```
## inputs
```json
{"refit":"wireVM-webmeet/tools/simulation/lookup41/profile_refit.py","fit":"wireVM-webmeet/tools/simulation/mass38/train.py","objective":"wireVM-webmeet/tools/simulation/fit.py","modifiers":"wireVM-webmeet/tools/simulation/modifiers104/binding.py","suffix":"wireVM-webmeet/tools/simulation/modifiers104/suffix.py","roles":"wireVM-webmeet/tools/simulation/roles103/expand.py","quantity":"wireVM-webmeet/tools/simulation/quantity100/adapter.py","encoder":"wireVM-webmeet/tools/simulation/fit31/encode.mjs","menu":"wireVM-webmeet/wireVMTools/profiling/sequence.mjs","corpus":"wireVM-webmeet/tests/lineage/simulation/${stage}/schedule.json","inventory":"wireVM-webmeet/tests/lineage/simulation/${stage}/inventory.json","allocation":"wireVM-webmeet/models/splits.json","studies":"wireVM-webmeet/tools/simulation/mass38/drawing-studies.json"}
```
