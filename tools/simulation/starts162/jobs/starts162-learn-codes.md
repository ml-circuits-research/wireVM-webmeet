# starts162-learn-codes

One measurement of what the policy learns from drawing rows, with word codes discovered from use. See memorise.py.

## parameters
```json
{"folder":{"type":"path","doc":"holds pack-*"},"out":{"type":"path","doc":"report, must not exist"},"copies":{"type":"int","doc":"name versions per written request"},"share":{"type":"int","doc":"eighths of the written requests"},"seed":{"type":"int","doc":"order of the rows"},"rows":{"type":"int","doc":"0 for all"},"test":{"type":"int","doc":"first name version of the test, 0 for copies"},"codes":{"type":"path","doc":"written by codes.py"}}
```

## command
```
~/nlp-venv/bin/python -Bu tools/simulation/starts162/memorise.py ${out} ${folder} ${copies} ${share} ${seed} ${rows} ${test} ${codes}
```

## inputs
```json
{"code":"tools/simulation/starts162/memorise.py"}
```

## resources
```json
{"mode":"shared","memGiB":28,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.25","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
