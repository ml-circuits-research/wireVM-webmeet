#!/bin/bash
# last.sh PROCESSES: round 22 (amounts that come off, a node picked first), written after late.sh, built like it: version 20, five name versions.
# Waits for its writers first.
cd /home/salboaie/work/sopworlds/wireVM-v36; . tools/simulation/starts162/home.sh
n=0; until grep -q '^done' runs/v39/writers-log22.txt; do sleep 5; n=$((n+5)); [ $n -lt 1500 ] || { echo "the writers did not end"; exit 1; }; done
export BATCH WEBMEET_EXECUTION=20 WEBMEET_SHOWN=$PWD/runs/v39/shown-words.json OMP_NUM_THREADS=1; mkdir -p runs/v39/last
python3 tools/check-batch.py $BATCH $CASES | tail -2
export F=$(ls $BATCH/authored/conv-z23[0-9].jsonl | paste -sd,)
one(){ nice -n 12 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/build.mjs $F $BATCH/names.jsonl runs/v39/last/rows-$1.jsonl 5 $1 8 > runs/v39/last/build-$1.log 2>&1 < /dev/null || echo "lane $1 failed: $(grep -m1 rror runs/v39/last/build-$1.log | cut -c1-250)"; }
export -f one; seq 0 7 | xargs -P $1 -I{} bash -c 'one {}'
echo "rows $(cat runs/v39/last/rows-*.jsonl | wc -l) $(git log --format=%h -1) $(date +%H:%M:%S) BUILT"
