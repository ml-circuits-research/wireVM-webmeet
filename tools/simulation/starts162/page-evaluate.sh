#!/bin/bash
# page-evaluate.sh STAGE CASES.jsonl|edits OUT_PREFIX: the cases, or the 300 changes to a prepared drawing, through the
# staged copy of the site, 8 processes, one merged table
cd "$(dirname "$0")/../../.."
D=tools/simulation/starts162; n=8
for i in $(seq 0 $((n-1))); do
  if [ "$2" = edits ]; then node $D/page-edits.mjs "$1" "$3.$i.json" $i $n || echo "lane $i failed"
  else node $D/page-cases.mjs "$1" "$2" "$3.$i.json" $i $n || echo "lane $i failed"; fi &
done; wait
python3 - "$3" $n <<'P'
import json,sys,os
p,n=sys.argv[1],int(sys.argv[2]);T={};rows=[];asked=0
for i in range(n):
    d=json.load(open(f'{p}.{i}.json'));rows+=d['rows'];asked+=d['confirmations']
    for g,t in d['totals'].items():
        for k,v in t.items():T.setdefault(g,{}).setdefault(k,0);T[g][k]+=v
json.dump(dict(stem=d['stem'],mode=d['mode'],confirmations=asked,totals=T,rows=rows),open(p+'.json','x'))
for i in range(n):os.remove(f'{p}.{i}.json')
print('group'.ljust(13)+''.join(k.rjust(12) for k in T['ALL']))
for g,t in sorted(T.items()):print(g.ljust(13)+''.join(str(v).rjust(12) for v in t.values()))
P
