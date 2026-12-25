# starts162-whole-without-marks

The same fit with marks on keys: the calls and results of a request send nothing back into the sequence and mark the keys of what they point at (see starts162-whole-marks).

The fit of starts162-whole-more with some written requests of starts162 left out by the first letter of their id. Continues from the weights of an earlier fit, with a smaller step. See whole.py, WITHOUT.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows"},"start":{"type":"path","doc":"weights to continue from"},"rate":{"type":"name","doc":"step of the fit"},"without":{"type":"name","doc":"first letters of the ids left out, joined by commas"},"old":{"type":"path","doc":"folder with the packs of the earlier rows"},"new":{"type":"path","doc":"folder with the packs of the rows of starts162"}}
```

## command
```
bash -c 'MARKS=keys START=${start} RATE=${rate} WITHOUT=${without} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} ${old} ${new}'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":40,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.3","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
