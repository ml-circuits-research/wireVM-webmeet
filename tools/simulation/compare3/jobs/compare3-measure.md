# compare3-measure

Turns a fit of FunctionGemma into one file for llama.cpp and measures it on the sets of wireVSS, in the real tools. The server runs on the graphics card for the length of the measurement.

## parameters
```json
{"name":{"type":"name","doc":"folder of the results below runs/compare/m"},"weights":{"type":"path","doc":"the .safetensors of the fit"},"tools":{"type":"path","doc":"the declarations of the fit"},"menu":{"type":"path","doc":"an archive of wireVSS or toolVSS of the same version of execution, for the tools and their settings"},"out":{"type":"path","doc":"prefix of the file for llama.cpp"}}
```

## command
```
bash -c '~/nlp-venv/bin/python tools/simulation/compare3/export.py ${weights} ${tools} ${menu} ${out} q8_0 && bash tools/simulation/compare3/serve.sh ${name} ${out} 4'
```

## inputs
```json
{"code":"tools/simulation/compare3/measure.sh"}
```

## resources
```json
{"mode":"shared","memGiB":12,"cwd":"/home/salboaie/work/sopworlds/wireVM-compare","env":{"SOP_GPU_MEM_FRACTION":"0.1","OMP_NUM_THREADS":"1"},"stallTimeoutMs":7200000}
```
