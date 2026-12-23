#!/bin/bash
# The splitter that made the training parts, FOLDER/cutter.json, is also the one measured.
# run.sh FOLDER NAME: fit, calibrate the two profile score slots on the same weights, then measure.
set -e
export NAMES=whole PAIRS=all REUSE=1
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; W=$1; [ -e $W/cutter.json ] && export CUTTER=$PWD/$W/cutter.json; S=$W/wireVSS-mass38-$2-731
. $D/home.sh; python3 tools/check-batch.py $BATCH $CASES
[ -e $S-joint.zip ] || bash $D/gpu.sh $S-joint.zip $W/pack-*/
[ -e $S.zip ] || SOP_GPU_LOCK=/home/salboaie/work/sopworlds/.pworker-home/control/gpu-shared.lock SOP_GPU_MEM_FRACTION=0.25 \
  ../soplang-nlu/tools/gpu-run.sh ~/nlp-venv/bin/python -Bu tools/simulation/lookup41/profile_refit.py /dev/shm/profile43 $S-joint.zip $S.zip
bash $D/evaluate.sh $S.zip $CASES/graph-requests.jsonl $W/held
bash $D/evaluate.sh $S.zip edits $W/edits
bash $D/evaluate.sh $S.zip $CASES/taught-phrasings.jsonl $W/seen
bash $D/evaluate.sh $S.zip $CASES/typed-arrows.jsonl $W/arrows
