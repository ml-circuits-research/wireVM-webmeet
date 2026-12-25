# starts162-whole-curve

The fit of starts162-whole-without on a share of the written requests of starts162, a smaller share being a part of a larger one: same start, same step, same files left out, so that two shares differ in nothing but the count of written wordings. For a learning curve: whether more written requests would help. See whole.py, WORDINGS.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows"},"start":{"type":"path","doc":"weights to continue from"},"rate":{"type":"name","doc":"step of the fit"},"share":{"type":"number","doc":"share of the written requests kept, between 0 and 1"},"without":{"type":"name","doc":"first letters of the ids left out, joined by commas"},"old":{"type":"path","doc":"folder with the packs of the earlier rows"},"new":{"type":"path","doc":"folder with the packs of the rows of starts162"}}
```

## command
```
bash -c 'START=${start} RATE=${rate} WITHOUT=${without} WORDINGS=${share} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} ${old} ${new}'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":40,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.3","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
