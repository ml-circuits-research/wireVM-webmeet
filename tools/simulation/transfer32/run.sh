#!/bin/bash
# Submit one architecture and training pool from wireVM-webmeet through pworker.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
python=${PYTHON:-python3}
scripts=tools/simulation/transfer32
base=runs/transfer32
mode=$1
tranche=$2
"$python" -Bu "$scripts"/clean.py "$mode" "$tranche"
node "$scripts"/parity.mjs "$mode" "$tranche"
"$python" -B "$scripts"/attach.py "$base"/rebuild "$base"/"$mode"-transfer32-"$tranche"-{all,linked}.json
