#!/bin/bash
# From wireVM-webmeet inside pworker, one matched backbone at a time.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
mode=$1
tranche=$2
seed=$3
scripts=tools/simulation/roles32
python=${PYTHON:-python3}
"$python" -Bu "$scripts"/fit_roles.py "$mode" "$tranche" "$seed"
node "$scripts"/parity.mjs "$mode" "$tranche" "$seed"
"$python" -B "$scripts"/assemble.py runs/roles32/rebuild runs/roles32/"$mode"-roles32-"$tranche"-*-"$seed".json
node "$scripts"/cross.mjs "$mode" "$tranche" "$seed"
