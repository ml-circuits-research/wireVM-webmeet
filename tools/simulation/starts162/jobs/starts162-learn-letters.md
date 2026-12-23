# starts162-learn-letters

One measurement of what the policy learns from drawing rows. The policy also sees how each word is written. See memorise.py.

## parameters
```json
{"folder":{"type":"path","doc":"holds pack-*"},"out":{"type":"path","doc":"report, must not exist"},"copies":{"type":"int","doc":"name versions per written request"},"share":{"type":"int","doc":"eighths of the written requests"},"seed":{"type":"int","doc":"order of the rows"},"rows":{"type":"int","doc":"0 for all"},"test":{"type":"int","doc":"first name version of the test, 0 for copies"}}
```

## command
```
bash -c 'LETTERS=1 SOP_GPU_LOCK=/home/salboaie/work/sopworlds/.pworker-home/control/gpu-shared.lock SOP_GPU_MEM_FRACTION=0.25 OMP_NUM_THREADS=2 ../soplang-nlu/tools/gpu-run.sh ~/nlp-venv/bin/python -Bu tools/simulation/starts162/memorise.py ${out} ${folder} ${copies} ${share} ${seed} ${rows} ${test}'
```

## inputs
```json
{"code":"tools/simulation/starts162/memorise.py"}
```

## resources
```json
{"mode":"shared","memGiB":24,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","launcher":false,"stallTimeoutMs":3600000}
```
