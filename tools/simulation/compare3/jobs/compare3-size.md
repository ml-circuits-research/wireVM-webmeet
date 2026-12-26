# compare3-size

One of the two policies made new in another size (`FORM` of `starts162/whole.py`), on a share of the written conversations, to tell whether toolVSS is held back by its size or by reading a request as one sum. The question, the three fits and how they are read: `../size.md`. No archive is written, only the counts: rows right among trained ones and among conversations never trained.

## parameters
```json
{"mode":{"type":"name","doc":"toolVSS or wireVSS"},"form":{"type":"name","doc":"sum:M:A:B or blocks:N:P"},"wordings":{"type":"name","doc":"share of the written conversations, 0 to 1"},"out":{"type":"path","doc":"prefix of the weights, in runs/compare"},"passes":{"type":"int","doc":"passes over the rows; 0 is a trial"},"seconds":{"type":"int","doc":"length of a timed trial, 0 for none"},"start":{"type":"path","doc":"weights to continue from"},"rate":{"type":"name","doc":"step of the fit"},"without":{"type":"name","doc":"first letters of the ids left out, joined by a colon"},"shown":{"type":"name","doc":"today or kept"},"list":{"type":"path","doc":"file with the folders of packs, one a line"},"replaced":{"type":"path","doc":"file with the ids of conversations built again; an empty file for none"}}
```

## command
```
bash -c 'MODEL=${mode} FORM=${form} WORDINGS=${wordings} MARKS=none SHOWN=${shown} SECONDS_ONLY=${seconds} START=${start} RATE=${rate} WITHOUT=${without} REPLACED=${replaced} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} $(cat ${list})'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":48,"cwd":"/home/salboaie/work/sopworlds/wireVM-compare","env":{"SOP_GPU_MEM_FRACTION":"0.38","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
