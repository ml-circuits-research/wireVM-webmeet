#!/bin/bash
# held.sh NAME ARCHIVE [reuse]: the evaluation set of round 14 in four lanes, summed.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; S=/tmp/claude-1000/s/004332530541/scratchpad/ops; [ -n "$3" ] && export WEBMEET_REUSE=1; export OMP_NUM_THREADS=1
A=$(realpath $2); for i in 0 1 2 3; do node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/messages.mjs $S/held-$i.jsonl $S/out-$1-$i.json $A > $S/out-$1-$i.log 2>&1 & done; wait
python3 - $1 <<'P'
import json,sys,collections
S='/tmp/claude-1000/s/004332530541/scratchpad/ops/';t=collections.defaultdict(lambda:[0,0,0])
for i in range(4):
    for r in json.load(open(f'{S}out-{sys.argv[1]}-{i}.json')).values():
        for k,v in r['kinds'].items():
            for j,f in enumerate(('right','messages','destroyed')):t[k][j]+=v[f]
new={'undo','redo','clear','reverse','redirect','reconnect','swap','place','move','copy','stretch','dimensions','group','ungroup','help'}
n=[sum(t[k][j] for k in new if k in t) for j in range(3)]
print(sys.argv[1],'| the operations left out:',n[0],'of',n[1],'right,',n[2],'destroy a node | the others beside them:',t['all'][0]-n[0],'of',t['all'][1]-n[1],'|',', '.join(f'{k} {t[k][0]}/{t[k][1]}' for k in sorted(new) if k in t))
P
