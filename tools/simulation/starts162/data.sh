#!/bin/bash
# FRAMES=a,b,c LABELS=names.jsonl CUTTER=weights.json data.sh FOLDER COPIES: build and pack all lanes. Each lane is independent.
set -e
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; W=$1; n=16
. $D/home.sh; python3 tools/check-batch.py $BATCH $CASES
mkdir $W; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
# WEBMEET_PLACEHOLDERS=tests/lineage/simulation/starts162/structure-words.json: the list goes with the packs.
[ -z "$WEBMEET_PLACEHOLDERS" ] || cp "$WEBMEET_PLACEHOLDERS" $W/placeholders.json
[ -z "$WEBMEET_VALUE_ORDER" ] || echo "$WEBMEET_VALUE_ORDER" > $W/value-order.txt
for i in $(seq 0 $((n-1))); do (
 nice node --import ./$D/hooks.mjs $D/build.mjs ${FRAMES:-$(ls $BATCH/authored/*.jsonl | paste -sd,)} ${LABELS:-$BATCH/names.jsonl} $W/rows-$i.jsonl $2 $i $n > $W/build-$i.log 2>&1 &&
 nice ~/nlp-venv/bin/python -B $D/fit.py pack $W/rows-$i.jsonl $W/pack-$i > $W/pack-$i.log 2>&1 || echo "lane $i failed") & done; wait
[ $(ls $W/pack-*/input4.npz | wc -l) = $n ] && echo finished
