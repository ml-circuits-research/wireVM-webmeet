#!/bin/bash
# outside.sh NAME ARCHIVE [reuse]: the requests that no tool serves, and the ordinary ones beside them.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; S=/tmp/claude-1000/s/004332530541/scratchpad/ops; [ -n "$3" ] && export WEBMEET_REUSE=1; export OMP_NUM_THREADS=1
node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/messages.mjs $S/outside-rows.jsonl $S/outx-$1.json $(realpath $2) > $S/outx-$1.log 2>&1
python3 - $1 <<'P'
import json,sys
for r in json.load(open(f'/tmp/claude-1000/s/004332530541/scratchpad/ops/outx-{sys.argv[1]}.json')).values():
    k=r['kinds'];print(sys.argv[1],'| no tool serves it:',{a:(k[a]['right'],k[a]['messages'],k[a]['destroyed']) for a in k if a in('cancel','all')},'(right, of, node destroyed)')
P
