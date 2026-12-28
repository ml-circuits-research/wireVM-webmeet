# starts162-policy

The fit of a small policy on any number of folders of packs, named one a line in a file, with the algebra of the wires said in the job (algebra.py). `model` is wireVSS or toolVSS. `form` is `none` to go on with the layers of `start`, or `blocks:N:4096` for a toolVSS that reads with N layers made new, everything around them begun from `start`, whichever policy that is of. `wires` is `keys` for the wires as algebra.py writes them, `links` is `apart` for the wires one, two and three links away with weights of their own, `order` is `links` for a wire read after every wire it names; `none` keeps each as it was. With `passes` 0 it takes thirty steps, the dearest first, and writes nothing.

## parameters
```json
{"model":{"type":"name","doc":"wireVSS, toolVSS or textVSA"},"form":{"type":"name","doc":"none or blocks:N:4096"},"wires":{"type":"name","doc":"keys or none"},"links":{"type":"name","doc":"apart or none"},"order":{"type":"name","doc":"links or none"},"out":{"type":"path","doc":"prefix of the weights"},"passes":{"type":"int","doc":"passes over the rows; 0 is a trial"},"seconds":{"type":"int","doc":"length of a timed trial, 0 for none"},"start":{"type":"path","doc":"weights to begin from"},"rate":{"type":"name","doc":"step of the fit"},"seed":{"type":"int","doc":"order of the rows and beginning of what is new"},"list":{"type":"path","doc":"file with the folders of packs, one a line"},"replaced":{"type":"path","doc":"file with the ids of conversations built again; an empty file for none"},"courtesy":{"type":"name","doc":"none, or 1: the rows teach the courtesies of the reply tool, and the archive says so"},"chunker":{"type":"path","doc":"none, or the weights file of syntacticChunker that made the rows; the archive holds its hash and runs without a syntactic reader"},"said":{"type":"path","doc":"none, or for smallTalk the textVSA archive whose word table it shares"},"names":{"type":"name","doc":"none, or for textVSA the share of the rows whose names mean other words, by lot; or `holes`: in a nominal group a word that is only ever a name is one and the same unknown word"},"layers":{"type":"name","doc":"none, or for textVSA from nothing the number of its layers of attention, five otherwise"},"syntax":{"type":"name","doc":"none, or for textVSA `kept`: it reads the wires of the syntax too"},"shown":{"type":"name","doc":"none: the list of words must be that of today; kept: the list of the folders, to repeat an earlier fit"},"held":{"type":"name","doc":"none, or 0 for smallTalk when holdout is already separate"}}
```

## command
```
bash -c 'HELD=${held} SAID_FROM=${said} COURTESY=${courtesy} CHUNKER=${chunker} LAYERS=${layers} SYNTAX=${syntax} SHOWN=${shown} NAMES=${names} MODEL=${model} FORM=${form} WIRES=${wires} LINKS=${links} ORDER=${order} SEED=${seed} SECONDS_ONLY=${seconds} START=${start} RATE=${rate} REPLACED=${replaced} ~/nlp-venv/bin/python -Bu tools/simulation/starts162/whole.py ${out} ${passes} $(cat ${list})'
```

## inputs
```json
{"code":"tools/simulation/starts162/whole.py"}
```

## resources
```json
{"mode":"shared","memGiB":56,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.38","OMP_NUM_THREADS":"2"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
