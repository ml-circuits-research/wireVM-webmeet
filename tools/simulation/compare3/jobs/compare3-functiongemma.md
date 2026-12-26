# compare3-functiongemma

The fine-tuning of FunctionGemma 270M on the rows of compare3/convert.sh. `method` is `full` (all weights but the embedding) or `lora`. `seconds` above 0 takes ordinary steps for that long and prints what a pass of `of` rows would take; a full fit has 0 there. The trainer itself caps PyTorch at 40% of the memory.

## parameters
```json
{"out":{"type":"path","doc":"prefix of the weights, in runs/compare"},"data":{"type":"path","doc":"prefix of the converted rows: NAME-0..3.jsonl.gz and NAME-test.jsonl.gz"},"tools":{"type":"path","doc":"the declarations"},"start":{"type":"path","doc":"the weights to go on from, or none"},"method":{"type":"name","doc":"full or lora"},"passes":{"type":"int","doc":"passes over the rows"},"batch":{"type":"int","doc":"rows of a step"},"rate":{"type":"name","doc":"step of the fit"},"seconds":{"type":"int","doc":"length of a timed trial, 0 for none"},"of":{"type":"int","doc":"rows of a whole pass, for the trial"},"keep":{"type":"int","doc":"1 writes the weights of a trial too"}}
```

## command
```
bash -c 'START=${start} METHOD=${method} BATCH=${batch} RATE=${rate} PASSES=${passes} SECONDS_ONLY=${seconds} ROWS_OF_A_PASS=${of} KEEP=${keep} TOOLS=${tools} TEST=${data}-test.jsonl.gz DATA=${data}-0.jsonl.gz:${data}-1.jsonl.gz:${data}-2.jsonl.gz:${data}-3.jsonl.gz ~/nlp-venv/bin/python -Bu tools/simulation/compare3/functiongemma.py ${out}'
```

## inputs
```json
{"code":"tools/simulation/compare3/functiongemma.py"}
```

## resources
```json
{"mode":"shared","memGiB":48,"cwd":"/home/salboaie/work/sopworlds/wireVM-compare","env":{"SOP_GPU_MEM_FRACTION":"0.4","OMP_NUM_THREADS":"2","RAYON_NUM_THREADS":"4","TOKENIZERS_PARALLELISM":"true","PYTORCH_CUDA_ALLOC_CONF":"expandable_segments:True","TORCHINDUCTOR_CACHE_DIR":"/dev/shm/compare3-inductor"},"stallTimeoutMs":3600000,"progress":"'step': (\\d+)"}
```
