# starts162-codes

The same check with word codes discovered from use. Keeps no weights.

## parameters
```json
{"folder":{"type":"path","doc":"holds pack-*"},"codes":{"type":"path","doc":"written by codes.py"},"out":{"type":"path","doc":"report, must not exist"}}
```

## command
```
bash -c 'CODES=${codes} SOP_GPU_LOCK=/home/salboaie/work/sopworlds/.pworker-home/control/gpu-shared.lock SOP_GPU_MEM_FRACTION=0.25 OMP_NUM_THREADS=2 ../soplang-nlu/tools/gpu-run.sh ~/nlp-venv/bin/python -Bu tools/simulation/starts162/memorise.py ${out} ${folder}/pack-*/'
```

## inputs
```json
{"code":"tools/simulation/starts162/memorise.py"}
```

## resources
```json
{"mode":"shared","memGiB":24,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","launcher":false,"stallTimeoutMs":3600000}
```
