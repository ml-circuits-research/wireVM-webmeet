#!/bin/bash
# evaluate.sh WEIGHTS.zip REQUESTS.jsonl OUT_PREFIX [split|released|components|whole]: LANES (default 8) processes, one merged table
cd "$(dirname "$0")/../../.."
D=tools/simulation/starts162; n=${LANES:-8}; mode=${4:-split}; script=evaluate; [ "$2" = edits ] && script=regress; H=${HOOKS:-./$D/hooks.mjs}
for i in $(seq 0 $((n-1))); do nice -n "${NICE:-0}" node --import "$H" $D/$script.mjs "$1" "$2" "$3.$i.json" $mode $i $n || echo "lane $i failed" & done; wait
python3 - "$3" $n <<'P'
import json,sys
p,n=sys.argv[1],int(sys.argv[2]);T={};rows=[]
for i in range(n):
    d=json.load(open(f'{p}.{i}.json'));rows+=d['rows']
    for g,t in d['totals'].items():
        for k,v in t.items():T.setdefault(g,{}).setdefault(k,0);T[g][k]+=v
json.dump(dict(stem=d['stem'],mode=d['mode'],totals=T,rows=rows),open(p+'.json','x'))
import os
for i in range(n):os.remove(f'{p}.{i}.json')
print(d['stem'].split('/')[-1],d['mode']);print('group'.ljust(13)+''.join(k.rjust(12) for k in T['ALL']))
for g,t in sorted(T.items()):print(g.ljust(13)+''.join(str(v).rjust(12) for v in t.values()))
P
