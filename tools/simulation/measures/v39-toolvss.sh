#!/bin/bash
# tool.sh: after the fit of v39 a short trial of toolVSS on the same rows and list of words, then three passes from its third pass on v38's rows.
# Owner, 26 December, 17:40: the newest toolVSS and toolLLM go into "Compare models" whatever their figures.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; export PWORKER_HOME=/home/salboaie/work/sopworlds/.pworker-home; G=$PWORKER_HOME/logs/gpu-jobs; B="node /home/salboaie/work/sopworlds/external/Ploinky-Worker/bin/pworker.mjs gpu-job"; say(){ echo "$(date +%H:%M:%S) $*"; }
n=0; until [ -s runs/v39/job.txt ]; do sleep 10; n=$((n+10)); [ $n -lt 9000 ] || { say "no fit of v39"; exit 1; }; done
wait_for(){ n=0; until ls $G/$1-0-*.exit >/dev/null 2>&1; do sleep 5; n=$((n+5)); [ $n -lt $2 ] || { say "$1 did not end in $2 s"; return 1; }; done; cat $G/$1-0-*.exit; }
submit(){ $B submit --kinds tools/simulation/compare3/jobs --kind compare3-toolvss --name $1 --param out=$2 --param passes=$3 --param seconds=$4 --param start=runs/compare/toolvss-v38-pass3.zip --param rate=0.0005 --param without=n:9c --param shown=kept --param list=runs/v39/folders.txt --param replaced=runs/v39/replaced.txt > runs/v39/submit-$1.txt 2>&1 < /dev/null; grep -oE 'gpu-[0-9a-f]{12}' runs/v39/submit-$1.txt | head -1; }
F=$(cat runs/v39/job.txt); X=$(wait_for $F 9000); say "v39 fit $F ended $X"; tail -3 $G/$F-0-*.log | cut -c1-300; [ "$X" = 0 ] || exit 1
T=$(submit toolvss-v39-trial runs/compare/tiny-toolvss-v39 0 20); [ -n "$T" ] || { tail -5 runs/v39/submit-toolvss-v39-trial.txt; exit 1; }; X=$(wait_for $T 1800); say "trial $T ended $X"; [ "$X" = 0 ] || { tail -4 $G/$T-0-*.log | cut -c1-300; exit 1; }
J=$(submit toolvss-v39 runs/compare/toolvss-v39 3 0); [ -n "$J" ] || exit 1; echo $J > runs/v39/job-tool.txt; say "toolVSS fit $J"
