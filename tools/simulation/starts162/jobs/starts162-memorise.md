# starts162-memorise

Check whether the small policy can learn drawing rows by heart and what more wordings bring. Keeps no weights.

## parameters
```json
{"folder":{"type":"path","doc":"holds pack-*"},"out":{"type":"path","doc":"report, must not exist"}}
```

## command
```
bash -c 'SOP_GPU_LOCK=/home/salboaie/work/sopworlds/.pworker-home/control/gpu-shared.lock SOP_GPU_MEM_FRACTION=0.25 OMP_NUM_THREADS=2 ../soplang-nlu/tools/gpu-run.sh ~/nlp-venv/bin/python -Bu tools/simulation/starts162/memorise.py ${out} ${folder}/pack-*/'
```

## inputs
```json
{"code":"tools/simulation/starts162/memorise.py"}
```

## resources
```json
{"mode":"shared","memGiB":24,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","launcher":false,"stallTimeoutMs":900000}
```
