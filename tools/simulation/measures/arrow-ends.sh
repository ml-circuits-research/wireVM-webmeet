#!/bin/bash
# ends.sh NAME ARCHIVE: the never-trained messages of round 15 (ends of arrows not said by name).
cd /home/salboaie/work/sopworlds/wireVM-webmeet; A=$(realpath $2); export OMP_NUM_THREADS=1; mkdir -p runs/v36/m
for i in $(seq 0 7); do node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/messages.mjs runs/v36/ends-$i.jsonl runs/v36/m/ends-$1-$i.json $A > runs/v36/m/ends-$1-$i.log 2>&1 < /dev/null & done; wait
python3 - $1 <<'P'
import json,sys
from collections import defaultdict
K={};t=defaultdict(lambda:[0,0,0]);R='runs/v36/'
for i in range(8):
    for l in open(f'{R}ends-{i}.jsonl'):r=json.loads(l);K[r['id']]=r['kind']
    for v in json.load(open(f'{R}m/ends-{sys.argv[1]}-{i}.json')).values():
        for x in v['rows']:
            for k in ('all',K[x['id']]):t[k][0]+=x['right'];t[k][1]+=1;t[k][2]+=x['destroyed']
print('ends',sys.argv[1],' | '.join(f'{k} {a} of {n}, destroy {d}' for k,(a,n,d) in t.items()))
P
