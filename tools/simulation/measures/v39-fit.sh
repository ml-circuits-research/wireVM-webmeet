#!/bin/bash
# fit.sh: waits for the packs, then a trial of thirty steps and three passes from the mean of v38. The queue runs one job at a time.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; export PWORKER_HOME=/home/salboaie/work/sopworlds/.pworker-home; G=$PWORKER_HOME/logs/gpu-jobs; B="node ../external/Ploinky-Worker/bin/pworker.mjs gpu-job"; say(){ echo "$(date +%H:%M:%S) $*"; }
n=0; until grep -q "^PACKED" runs/v39/chain-log.txt; do pgrep -f "bash runs/v39/chain.s[h]" >/dev/null || { sleep 2; grep -q "^PACKED" runs/v39/chain-log.txt || { say "the packing ended without packs"; exit 1; }; }; sleep 5; n=$((n+5)); [ $n -lt 4000 ] || exit 1; done
node tools/simulation/starts162/shown-words.mjs --check runs/v39/packs/full/shown-words.json || { say "the list is behind"; exit 1; }
submit(){ $B submit --kinds tools/simulation/starts162/jobs --kind starts162-whole-list --name $1 --param out=$2 --param passes=$3 --param start=runs/v38/slot-mean.zip --param rate=0.00006 --param without=n:9c --param marks=none --param list=runs/v39/folders.txt --param replaced=runs/v39/replaced.txt > runs/v39/submit-$1.txt 2>&1; grep -oE 'gpu-[0-9a-f]{12}' runs/v39/submit-$1.txt | head -1; }
T=$(submit v39-trial runs/v39/trial-fit 0); say "trial $T"; [ -n "$T" ] || { cat runs/v39/submit-v39-trial.txt; exit 1; }
until ls $G/$T-0-*.exit >/dev/null 2>&1; do sleep 5; done; X=$(cat $G/$T-0-*.exit); grep "'passes': 0" $G/$T-0-*.log | cut -c1-200; tail -2 $G/$T-0-*.log | cut -c1-300; say "trial ended $X"; [ "$X" = 0 ] || exit 1
J=$(submit v39-rounds-20-22 runs/v39/fit 3); [ -n "$J" ] || exit 1; echo $J > runs/v39/job.txt; say "fit $J"
