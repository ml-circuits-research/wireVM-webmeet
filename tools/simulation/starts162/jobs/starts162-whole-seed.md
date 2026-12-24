# starts162-whole-seed

The fit of starts162-whole with another seed: the same rows in another order. Used to measure how far two fits of the same data lie apart. See whole.py.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows"},"seed":{"type":"int","doc":"seed of the order of the rows"},"old":{"type":"path","doc":"folder with the packs of the earlier rows"},"new":{"type":"path","doc":"folder with the packs of the new rows"}}
```

## command
```
bash -c 'SEED=${seed} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} ${old} ${new}'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":40,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.3","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
