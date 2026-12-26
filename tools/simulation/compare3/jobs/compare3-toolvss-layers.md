# compare3-toolvss-layers

The fit of the toolVSS that reads with a transformer of few layers, on any number of folders of packs: the rows, their order and the steps are those of starts162-whole-list. Its layers are made new; everything around them starts from `start`, whichever policy that is of. With `passes` 0 it takes thirty steps, or ordinary steps for `seconds`, and writes nothing.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/compare"},"layers":{"type":"int","doc":"layers of attention, 1 to 4"},"passes":{"type":"int","doc":"passes over the rows; 0 is a trial"},"seconds":{"type":"int","doc":"length of a timed trial, 0 for none"},"start":{"type":"path","doc":"weights of the parts around the layers"},"rate":{"type":"name","doc":"step of the fit"},"seed":{"type":"int","doc":"order of the rows and beginning of the layers"},"list":{"type":"path","doc":"file with the folders of packs, one a line"},"replaced":{"type":"path","doc":"file with the ids of conversations built again; an empty file for none"}}
```

## command
```
bash -c 'MODEL=toolVSS FORM=blocks:${layers}:4096 SEED=${seed} MARKS=none SECONDS_ONLY=${seconds} START=${start} RATE=${rate} REPLACED=${replaced} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} $(cat ${list})'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":48,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.38","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
