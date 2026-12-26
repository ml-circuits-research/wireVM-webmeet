#!/bin/bash
# full.sh PROCESSES: every written conversation built again by the tools of one commit under version 20, five name
# versions, in 64 lanes; then the pairs about things that are not on the drawing (absent.py), two name versions.
# SIGUSR1 to the xargs adds a process, SIGUSR2 takes one away.
cd /home/salboaie/work/sopworlds/wireVM-v36; . tools/simulation/starts162/home.sh
export BATCH WEBMEET_EXECUTION=20 WEBMEET_SHOWN=$PWD/runs/v39/shown-words.json OMP_NUM_THREADS=1
python3 tools/simulation/starts162/absent.py runs/v39/absent.jsonl $BATCH/authored/conv-*.jsonl | cut -c1-200
export F=$(ls $BATCH/authored/*.jsonl | paste -sd,)
one(){ set -- ${1/:/ }; if [ $1 = a ]; then A=runs/v39/absent.jsonl; D=runs/v39/absent; C=2; N=16; else A=$F; D=runs/v39/full; C=5; N=64; export SKETCH_OVERLAY=$BATCH/overlay/sketch.jsonl TELLER_OVERLAY=$BATCH/overlay/teller.jsonl; fi
nice -n 12 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/build.mjs $A $BATCH/names.jsonl $D/rows-$2.jsonl $C $2 $N > $D/build-$2.log 2>&1 || echo "lane $1 $2 failed: $(grep -m1 rror $D/build-$2.log | cut -c1-250)"; }
export -f one; (seq -f 'a:%g' 0 15; seq -f 'f:%g' 0 63) | xargs -P $1 -I{} bash -c 'one {}'
echo "rows $(cat runs/v39/full/rows-*.jsonl | wc -l) and $(cat runs/v39/absent/rows-*.jsonl | wc -l) $(git log --format=%h -1) $(date +%H:%M:%S) BUILT"
