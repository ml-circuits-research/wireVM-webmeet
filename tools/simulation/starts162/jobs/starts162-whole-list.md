# starts162-whole-list

The fit of wireVSS on any number of folders of packs, named one a line in a file. It continues from the weights of an earlier fit. Written requests are left out by the first letters of their ids, joined by a colon. `marks` is `none`, or `keys` for the fast variant, in which the calls and results of a request send nothing back into the sequence and mark the keys of what they point at. See whole.py. The rows lie in the memory of the graphics processor: 711,206 of them did not fit under 0.30 of the machine's memory. The cap is 0.38; 0.40 is the most any fit may take on this machine.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/"},"passes":{"type":"int","doc":"passes over the rows; 0 is a trial of thirty steps"},"start":{"type":"path","doc":"weights to continue from"},"rate":{"type":"name","doc":"step of the fit"},"without":{"type":"name","doc":"first letters of the ids left out, joined by a colon"},"marks":{"type":"name","doc":"none or keys"},"list":{"type":"path","doc":"file with the folders of packs, one a line"},"replaced":{"type":"path","doc":"file with the ids of conversations built again; an empty file for none"}}
```

## command
```
bash -c 'MARKS=${marks} START=${start} RATE=${rate} WITHOUT=${without} REPLACED=${replaced} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} $(cat ${list})'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":48,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.38","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
