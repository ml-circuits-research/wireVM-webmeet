#!/bin/bash
# Submit from the shared project root through pworker.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
mode=$1
history=$2
seed=$3
tools=wireVM-webmeet/tools/simulation/references33
panel=nlu-demo/benchmarks/webmeet/scripts/context/references31
work=wireVM-webmeet/runs/references33
"${PYTHON:-python3}" -Bu "$tools/projection.py" "$mode" "$history" "$seed"
node "$tools/parity.mjs" "$mode" "$history" "$seed"
for treatment in random contrast; do
  name="$mode-input4-references33-$history-$treatment-$seed"
  zip="$work/$history/$mode-input4-$treatment-$seed.zip"
  node "$panel/record.mjs" "$mode" input4 "$zip" "$name"
  node "$panel/score.mjs" "$name"
done
