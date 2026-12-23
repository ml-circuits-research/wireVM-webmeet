# starts162-whole

One policy fitted on every drawing row packed for version 2 of execution. See whole.py. Writes trial weights after each pass.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows"},"old":{"type":"path","doc":"folder with the packs of the earlier rows"},"new":{"type":"path","doc":"folder with the packs of the new rows"}}
```

## command
```
~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} ${old} ${new}
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":40,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.3","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
