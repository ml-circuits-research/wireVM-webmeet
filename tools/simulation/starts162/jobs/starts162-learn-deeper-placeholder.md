# starts162-learn-deeper-placeholder

One measurement of what the policy learns from drawing rows. Three more layers and placeholders for unknown words. See memorise.py.

## parameters
```json
{"folder":{"type":"path","doc":"holds pack-*"},"out":{"type":"path","doc":"report, must not exist"},"copies":{"type":"int","doc":"name versions per written request"},"share":{"type":"int","doc":"eighths of the written requests"},"seed":{"type":"int","doc":"order of the rows"},"rows":{"type":"int","doc":"0 for all"},"test":{"type":"int","doc":"first name version of the test, 0 for copies"}}
```

## command
```
DEEPER=3 PLACEHOLDER=1 ~/nlp-venv/bin/python -Bu tools/simulation/starts162/memorise.py ${out} ${folder} ${copies} ${share} ${seed} ${rows} ${test}
```

## inputs
```json
{"code":"tools/simulation/starts162/memorise.py"}
```

## resources
```json
{"mode":"shared","memGiB":28,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.25","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
