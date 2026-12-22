#!/bin/bash
# Submit from wireVM-webmeet through pworker.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
python=${PYTHON:-python3}
scripts=tools/simulation/balancedPointer34
if test "$1" = prepare; then
  "$python" -Bu "$scripts"/pool.py
else
  "$python" -Bu "$scripts"/fit_balanced.py "$1"
  "$python" -B "$scripts"/restore.py "$1" --check
  node "$scripts"/verify.mjs "$1"
fi
