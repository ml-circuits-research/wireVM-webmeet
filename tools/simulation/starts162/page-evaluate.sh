#!/bin/bash
# page-evaluate.sh STAGE CASES.jsonl OUT_PREFIX: the cases through the staged copy of the site, 8 processes, one merged table
cd "$(dirname "$0")/../../.."
D=tools/simulation/starts162; n=8
for i in $(seq 0 $((n-1))); do node $D/page-cases.mjs "$1" "$2" "$3.$i.json" $i $n || echo "lane $i failed" & done; wait
python3 - "$3" $n <<'P'
import json,sys,os
p,n=sys.argv[1],int(sys.argv[2]);T={};rows=[]
for i in range(n):
    d=json.load(open(f'{p}.{i}.json'));rows+=d['rows']
    for g,t in d['totals'].items():
        for k,v in t.items():T.setdefault(g,{}).setdefault(k,0);T[g][k]+=v
json.dump(dict(stem=d['stem'],mode=d['mode'],totals=T,rows=rows),open(p+'.json','x'))
for i in range(n):os.remove(f'{p}.{i}.json')
print('group'.ljust(13)+''.join(k.rjust(12) for k in T['ALL']))
for g,t in sorted(T.items()):print(g.ljust(13)+''.join(str(v).rjust(12) for v in t.values()))
P
