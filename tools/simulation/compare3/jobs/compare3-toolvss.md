# compare3-toolvss

The fit of toolVSS on any number of folders of packs, named one a line in a file: the rows, their order and the steps are those of starts162-whole-list, only the policy is the other one. It starts from the last weights of toolVSS (22 December). `shown` is `today` for a real fit, which checks the list of words against the data, or `kept` for a trial on earlier packs. `seconds` above 0, with 0 passes, takes ordinary steps for that long and prints what a whole pass would take.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/compare"},"passes":{"type":"int","doc":"passes over the rows; 0 is a trial"},"seconds":{"type":"int","doc":"length of a timed trial, 0 for none"},"start":{"type":"path","doc":"weights to continue from"},"rate":{"type":"name","doc":"step of the fit"},"without":{"type":"name","doc":"first letters of the ids left out, joined by a colon"},"shown":{"type":"name","doc":"today or kept"},"list":{"type":"path","doc":"file with the folders of packs, one a line"},"replaced":{"type":"path","doc":"file with the ids of conversations built again; an empty file for none"}}
```

## command
```
bash -c 'MODEL=toolVSS MARKS=none SHOWN=${shown} SECONDS_ONLY=${seconds} START=${start} RATE=${rate} WITHOUT=${without} REPLACED=${replaced} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} $(cat ${list})'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":48,"cwd":"/home/salboaie/work/sopworlds/wireVM-compare","env":{"SOP_GPU_MEM_FRACTION":"0.38","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
