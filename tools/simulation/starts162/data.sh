#!/bin/bash
# FRAMES=a,b,c LABELS=names.jsonl data.sh FOLDER COPIES: build and pack all lanes. Each lane is independent.
set -e
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; W=$1; n=16
. $D/home.sh; python3 tools/check-batch.py $BATCH $CASES
mkdir $W; export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
# Rows are built and packed for the version of execution in WEBMEET_EXECUTION, 2 if not set.
export WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-2}
# From version 8 a story sentence is sketched: the earlier segments judged to tell a story are taught as sketches.
[ $WEBMEET_EXECUTION -ge 8 ] && [ -f $BATCH/overlay/sketch.jsonl ] && export SKETCH_OVERLAY=$BATCH/overlay/sketch.jsonl
[ $WEBMEET_EXECUTION -ge 8 ] && [ -f $BATCH/overlay/interview.jsonl ] && export INTERVIEW_OVERLAY=$BATCH/overlay/interview.jsonl
for i in $(seq 0 $((n-1))); do (
 nice node --import ./$D/hooks.mjs $D/build.mjs ${FRAMES:-$(ls $BATCH/authored/*.jsonl | paste -sd,)} ${LABELS:-$BATCH/names.jsonl} $W/rows-$i.jsonl $2 $i $n > $W/build-$i.log 2>&1 &&
 nice ~/nlp-venv/bin/python -B $D/fit.py pack $W/rows-$i.jsonl $W/pack-$i > $W/pack-$i.log 2>&1 || echo "lane $i failed") & done; wait
[ $(ls $W/pack-*/input4.npz | wc -l) = $n ] && echo finished
