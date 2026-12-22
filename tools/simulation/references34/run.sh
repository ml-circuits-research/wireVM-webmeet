#!/bin/bash
# From the parent workspace directory via pworker.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
py=${PYTHON:-python3}
tools=wireVM-webmeet/tools/simulation/references34
panel=nlu-demo/benchmarks/webmeet/scripts/context
if test "$1" = prepare; then
  "$py" -Bu "$tools/prepare34.py"
  exit 0
fi
mode=$1
allocation=$2
seed=$3
"$py" -Bu "$tools/fit34.py" "$mode" "$allocation" "$seed"
"$py" -Bu "$tools/project34.py" "$mode" "$allocation" "$seed"
node "$tools/parity34.mjs" "$mode" "$allocation" "$seed"
zip="wireVM-webmeet/runs/references34/$allocation/$mode-input4-contrast-$seed.zip"
name="$mode-input4-references34-$allocation-contrast-$seed"
node "$panel/references31/record.mjs" "$mode" input4 "$zip" "$name"
node "$panel/references31/score.mjs" "$name"
node "$panel/exchanges/panel.mjs" "$mode" "$zip" diagram "nlu-demo/benchmarks/webmeet/results/context/references34/boards/$name.jsonl"
