#!/bin/bash
# chain.sh: the word list of today, the packs of version 20, then (when the card is free) a trial and three passes from the mean of v38.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; export PWORKER_HOME=/home/salboaie/work/sopworlds/.pworker-home; G=$PWORKER_HOME/logs/gpu-jobs; B="node ../external/Ploinky-Worker/bin/pworker.mjs gpu-job"; say(){ echo "$(date +%H:%M:%S) $*"; }
W=$PWD/runs/v39/shown-words.json
bash runs/v39/last.sh 8 > runs/v39/last-log.txt 2>&1; cat runs/v39/last-log.txt | tail -3; grep -q BUILT runs/v39/last-log.txt && ! grep -q failed runs/v39/last-log.txt || { say 'round 22 was not built'; exit 1; }
(. tools/simulation/starts162/home.sh; python3 tools/check-batch.py $BATCH $CASES > runs/v39/check-batch.txt 2>&1) || { say "check-batch failed: $(tail -2 runs/v39/check-batch.txt)"; exit 1; }; say "batch checked"
node tools/simulation/starts162/shown-words.mjs --write $W 10 || exit 1
pack(){ (cd ../wireVM-v36; WEBMEET_EXECUTION=20 WEBMEET_SHOWN=$W tools/simulation/starts162/repack.sh $1 $2 14 $3) > $2.log 2>&1; grep "failed\|without" $2.log; tail -1 $2.log; grep -q failed $2.log && { say "a lane of $1 failed"; exit 1; }; [ "$(ls $2/pack-*/links.npz | wc -l)" = "$(ls $1/rows-*.jsonl | wc -l)" ] || { say "packs of $1 missing"; exit 1; }; }
P=runs/v39/packs; mkdir -p $P; rm -f $P/list
for f in full absent late last remarks-back; do pack runs/v39/$f $P/$f; echo $P/$f >> $P/list; done
pack runs/v38/know/rows $P/know; echo $P/know >> $P/list
pack runs/allk2 $P/old runs/v38/replaced.txt; echo $P/old >> $P/list
cp $P/list runs/v39/folders.txt; : > runs/v39/replaced.txt; say "packed, free $(df -BG --output=avail . | tail -1)"; echo PACKED
