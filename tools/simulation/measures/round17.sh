#!/bin/bash
# run17.sh NAME ARCHIVE: the messages of round 17 that no fit was taught, one version of the names each.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; S=$PWD/runs/v38/kept17; A=$(realpath $2); export OMP_NUM_THREADS=1
for i in $(seq 0 11); do node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/messages.mjs $S/rows-$i.jsonl $S/$1-$i.json $A > $S/$1-$i.log 2>&1 & done; wait
python3 - $1 <<'P'
import json,sys,collections
S='runs/v38/kept17/';X=[];K={}
new=set(open('runs/v34/replaced.txt').read().split())
for i in range(12):
    for l in open(f'{S}rows-{i}.jsonl'):r=json.loads(l);K[r['id']]=r['kind'][5:]
    for v in json.load(open(f'{S}{sys.argv[1]}-{i}.json')).values():X+=v['rows']
conv=lambda x:x['id'].rsplit('-',3)[0]
isnew=lambda x:conv(x) in new or conv(x).split('-',1)[-1] in new
for n,Y in (('all',X),('node not named',[x for x in X if isnew(x)]),('node named',[x for x in X if not isnew(x)])):print(sys.argv[1],'|',n,sum(x['right'] for x in Y),'of',len(Y),'right,',sum(x['exact'] for x in Y),'in the declared order,',sum(x['destroyed'] for x in Y),'destroy a node')
t=collections.defaultdict(lambda:[0,0])
for x in X:t[K[x['id']]][0]+=x['right'];t[K[x['id']]][1]+=1
print('   ',', '.join(f'{k} {a}/{b}' for k,(a,b) in sorted(t.items(),key=lambda q:q[1][0]/q[1][1]) if b>=20))
P
