#!/bin/bash
# Execute from the project root inside pworker only.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
python=${PYTHON:-python3}
scripts=wireVM-webmeet/tools/simulation/references32
panel=nlu-demo/benchmarks/webmeet/scripts/context/references31
work=wireVM-webmeet/runs/references32

case "$1" in
  prepare) "$python" -Bu "$scripts/prepare.py" ;;
  pair)
    mode=$2
    seed=$3
    "$python" -Bu "$scripts/refit32.py" "$mode" "$seed"
    for arm in follow full; do
      name="$mode-input4-references32-$arm-$seed"
      node "$panel/record.mjs" "$mode" input4 "$work/$name.zip" "$name"
      node "$panel/score.mjs" "$name"
    done
    ;;
  *) echo "Expected prepare or pair" >&2; exit 1 ;;
esac
