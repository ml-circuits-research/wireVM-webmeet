# starts162-whole-share

The fit of starts162-whole on a share of the written requests of starts162: the earlier rows stay, and of the new wordings only the share is trained. Two or three shares give a learning curve: whether more written requests would help. See whole.py.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows"},"share":{"type":"string","doc":"share of the written requests kept, between 0 and 1"},"old":{"type":"path","doc":"folder with the packs of the earlier rows"},"new":{"type":"path","doc":"folder with the packs of the new rows"}}
```

## command
```
bash -c 'WORDINGS=${share} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} ${old} ${new}'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":40,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.3","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
