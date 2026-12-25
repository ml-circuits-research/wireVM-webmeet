# starts162-whole-six-marks

The same fit with marks on keys (see starts162-whole-marks).

The fit of starts162-whole-without with a third, a fourth, a fifth and a sixth folder of packs: files of the batch that were written after its rows were built and are built on their own, round by round. See whole.py.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows"},"start":{"type":"path","doc":"weights to continue from"},"rate":{"type":"name","doc":"step of the fit"},"without":{"type":"name","doc":"first letters of the ids left out, joined by commas"},"old":{"type":"path","doc":"folder with the packs of the earlier rows"},"new":{"type":"path","doc":"folder with the packs of the rows of starts162"},"more":{"type":"path","doc":"folder with the packs of the files of starts162 built later"},"most":{"type":"path","doc":"folder with the packs of the files built after those"},"last":{"type":"path","doc":"folder with the packs of the files built after those"},"latest":{"type":"path","doc":"folder with the packs of the files built last"}}
```

## command
```
bash -c 'MARKS=keys START=${start} RATE=${rate} WITHOUT=${without} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} ${old} ${new} ${more} ${most} ${last} ${latest}'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":40,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.3","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
