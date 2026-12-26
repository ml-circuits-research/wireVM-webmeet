#!/bin/bash
# play.sh SET ARCHIVE: my own messages runs/v39/odd/SET-?.jsonl played, a line each.
cd ${ROOT:-/home/salboaie/work/sopworlds/wireVM-webmeet}; O=/home/salboaie/work/sopworlds/wireVM-webmeet/runs/v39/odd; export OMP_NUM_THREADS=1
for f in $O/$1-[0-9].jsonl; do timeout 80 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/said.mjs $2 $f ${f%.jsonl}.json < /dev/null > ${f%.jsonl}.log 2>&1 & done; wait
python3 - $O/$1 <<'P'
import json,sys,glob
R=[r for f in sorted(glob.glob(sys.argv[1]+'-[0-9].json')) for r in json.load(open(f))]
for r in R:
    new=[a for a in r['after'] if a not in r['nodes']];gone=[a for a in r['nodes'] if a not in r['after']]
    print(r['say'][:60],'| +',len(new),new[:7],*(['gone',gone] if gone else []),*(['arrows',r['arrows']] if r['arrows'] else []),*([r['look']] if r.get('look') else []),'|',' ; '.join(r['calls'])[:100],'|',r['reply'][:120].replace('\n',' / '))
P
