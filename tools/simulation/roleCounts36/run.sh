#!/bin/bash
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
export POINTER35_PHASE=scene
python=${PYTHON:-python3}
scripts=tools/simulation/roleCounts36
"$python" -Bu "$scripts"/fit_counts.py "$1"
"$python" -B "$scripts"/count_archive.py "$1" --check
node "$scripts"/verify.mjs "$1"
