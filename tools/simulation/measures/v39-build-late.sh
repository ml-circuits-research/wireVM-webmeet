#!/bin/bash
# late.sh PROCESSES: rounds 20 and 21, written after the build of full.sh, built like it: version 20, five name versions.
# Waits for the writers of round 21 first.
cd /home/salboaie/work/sopworlds/wireVM-v36; . tools/simulation/starts162/home.sh
n=0; until grep -q '^done' runs/v39/writers-log21.txt; do sleep 5; n=$((n+5)); [ $n -lt 1500 ] || { echo "the writers did not end"; exit 1; }; done
export BATCH WEBMEET_EXECUTION=20 WEBMEET_SHOWN=$PWD/runs/v39/shown-words.json OMP_NUM_THREADS=1; mkdir -p runs/v39/late
python3 tools/check-batch.py $BATCH $CASES | tail -2
export F=$(ls $BATCH/authored/conv-z1[0-2][0-9].jsonl $BATCH/authored/conv-z2*.jsonl | paste -sd,)
one(){ nice -n 12 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/build.mjs $F $BATCH/names.jsonl runs/v39/late/rows-$1.jsonl 5 $1 24 > runs/v39/late/build-$1.log 2>&1 < /dev/null || echo "lane $1 failed: $(grep -m1 rror runs/v39/late/build-$1.log | cut -c1-250)"; }
export -f one; seq 0 23 | xargs -P $1 -I{} bash -c 'one {}'
echo "rows $(cat runs/v39/late/rows-*.jsonl | wc -l) $(git log --format=%h -1) $(date +%H:%M:%S) BUILT"
