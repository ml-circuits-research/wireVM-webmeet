#!/bin/bash
# Run from wireVM-webmeet via pworker. Keep the fitted parent and each seed.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
scripts=tools/simulation/fit31
data=runs/fit31
python=${PYTHON:-python3}
case "$1" in
  prepare)
    "$python" -Bu "$scripts"/prepare.py "$2" ;;
  fit)
    mode=$2
    condition=$3
    "$python" -Bu "$scripts"/fit_projection.py "$mode" "$condition"
    node "$scripts"/parity.mjs "$data" "$mode" "$condition"
    "$python" -Bu "$scripts"/assemble.py "$data"/rebuild "$data/$mode-$condition"-*-73?.json ;;
  *) exit 1 ;;
esac
