# compare3-serve

Measures a language model that is already a file for llama.cpp on the sets of wireVSS, in the real tools, with the syntactic reader (hooks.mjs) or with syntacticChunker in its place (chunker-hooks.mjs). The server runs on the graphics card for the length of the measurement.

## parameters
```json
{"name":{"type":"name","doc":"folder of the results below runs/compare/m"},"out":{"type":"path","doc":"prefix of the file for llama.cpp: OUT.gguf, OUT.json"},"sets":{"type":"name","doc":"measure, or kept for the sets of kept.sh and probes.sh"},"hooks":{"type":"name","doc":"hooks.mjs or chunker-hooks.mjs"},"chunker":{"type":"path","doc":"weights of syntacticChunker, read only with chunker-hooks.mjs"}}
```

## command
```
bash -c 'export HOOKS=${hooks} SETS=${sets}; [ ${hooks} = chunker-hooks.mjs ] && export WEBMEET_CHUNKER=$(realpath ${chunker}); bash tools/simulation/compare3/serve.sh ${name} ${out} 4'
```

## inputs
```json
{"code":"tools/simulation/compare3/measure.sh"}
```

## resources
```json
{"mode":"shared","memGiB":12,"cwd":"/home/salboaie/work/sopworlds/wireVM-webmeet","env":{"SOP_GPU_MEM_FRACTION":"0.1","OMP_NUM_THREADS":"1"},"stallTimeoutMs":7200000}
```
