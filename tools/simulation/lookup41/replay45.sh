#!/usr/bin/env bash
# One pworker CPU job per training archive. No policy labels inferred from text.
set -eu
cd wireVM-webmeet
name=$1
work=$2
lanes=$3
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
ids=()
for ((lane=0;lane<lanes;lane++)); do
  node tools/simulation/lookup41/replay.mjs "$name" opus "$work" "$lane" "$lanes" &
  ids+=($!)
done
failed=0
for pid in "${ids[@]}"; do wait "$pid" || failed=1; done
if [ "$failed" -ne 0 ]; then exit 1; fi
"$HOME/nlp-venv/bin/python" -Bu tools/simulation/lookup41/prepare.py "$name" opus 3 "$work"
