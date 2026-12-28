#!/bin/bash
# kept.sh ARCHIVE OUT [LANES] [LIMIT]: measure one policy on the kept-out sets not in measure.sh:
# questions of fact (knowledge163/heldout.jsonl), round 17 kept out (kept162/round17.jsonl.gz), and
# written messages kept out before round 14 (kept162/before-round14.jsonl.gz).
# LANES defaults to 4; LIMIT defaults to 0 (all cases per set).
# Optional env: WITH_MEASURE=1 (also run compare3/measure.sh NAME ARCHIVE LANES), REPLACED (file of ids for named/not-named split), NICE (15).
# HOOKS=chunker-hooks.mjs WEBMEET_CHUNKER=weights.sc.gz: textVSA without a reader.
set -euo pipefail; HK=$(basename "${HOOKS:-hooks.mjs}")
cd "$(dirname "$0")/../../.."; export OMP_NUM_THREADS=1
A=$(realpath "$1"); O=$(mkdir -p "$2" && realpath "$2"); L=${3:-4}; LIMIT=${4:-0}; NICE=${NICE:-15}
D=tools/simulation/starts162; K=../nlu-demo/benchmarks/webmeet/cases/context/kept162
H="nice -n $NICE node --import ./tools/simulation/compare3/$HK"
TMP=$O/.tmp; mkdir -p "$TMP"; trap 'rm -rf "$TMP"' EXIT
echo "$(date +%H:%M:%S) $(basename "$O") tools of $(git rev-parse --short HEAD)"
if [ "${WITH_MEASURE:-0}" = 1 ]; then
  bash tools/simulation/compare3/measure.sh "$(basename "$O")" "$A" "$L" > "$O/measure.txt" 2>&1 < /dev/null
  cat "$O/measure.txt"
fi
export COMPARE_LOG=$O/calls
# 1. Questions of fact via starts162/known.sh
KH=../nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl
if [ "$LIMIT" -gt 0 ]; then head -n "$LIMIT" "$KH" > "$TMP/known.jsonl"; KH=$TMP/known.jsonl; fi
HOOKS=./tools/simulation/compare3/$HK CASES_FILE=$KH NICE=$NICE bash $D/known.sh "$A" "$O/known" "$L" > "$O/known.txt" 2>&1 < /dev/null
# 2. Shard gzipped kept162 message sets and run starts162/messages.mjs
python3 - "$K" "$TMP" "$L" "$LIMIT" <<'P'
import gzip,json,sys
K,tmp,L,lim=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
for tag,name in (('r17','round17.jsonl.gz'),('clean','before-round14.jsonl.gz')):
    rows=[l for l in gzip.open(f'{K}/{name}','rt') if l.strip()]
    if lim>0: rows=[l for l in rows if json.loads(l)['id'].endswith('-w')][:lim]
    shards=[[] for _ in range(L)]
    for i,l in enumerate(rows): shards[i%L].append(l)
    for i,s in enumerate(shards):
        if s: open(f'{tmp}/{tag}-{i}.jsonl','w').writelines(s)
P
(for f in "$TMP"/r17-*.jsonl "$TMP"/clean-*.jsonl; do
  [ -e "$f" ] || continue; b=$(basename "$f" .jsonl)
  echo "$D/messages.mjs $f $O/$b.json $A"
done) | xargs -P "$L" -I{} sh -c "$H {} >> $O/log.txt 2>&1 < /dev/null || echo 'failed: {}' | cut -c1-120"
python3 - "$O" "$K" "${REPLACED:-}" <<'P'
import json,glob,gzip,sys,collections
o,K,rep=sys.argv[1],sys.argv[2],sys.argv[3]
KC=collections.Counter(r['result'] for f in sorted(glob.glob(o+'/known-*.json')) for r in json.load(open(f))['rows'])
print('questions of fact',sum(KC.values()),dict(KC))
X=[x for f in sorted(glob.glob(o+'/r17-*.json')) for v in json.load(open(f)).values() for x in v['rows']]
print('round 17',sum(x['right'] for x in X),'of',len(X),'right,',sum(x['destroyed'] for x in X),'destroyed')
C=[x for f in sorted(glob.glob(o+'/clean-*.json')) for v in json.load(open(f)).values() for x in v['rows']]
kinds={json.loads(l)['id']:json.loads(l).get('kind','')[5:] for l in gzip.open(f'{K}/before-round14.jsonl.gz','rt') if l.strip()}
groups=[('all',C)]
if rep:
    new=set(open(rep).read().split())
    conv=lambda x:x['id'].rsplit('-',3)[0]
    isnew=lambda x:conv(x) in new or conv(x).split('-',1)[-1] in new
    groups+=[('node not named',[x for x in C if isnew(x)]),('node named',[x for x in C if not isnew(x)])]
for n,Y in groups:
    print('before-round14 |',n,sum(x['right'] for x in Y),'of',len(Y),'right,',sum(x['exact'] for x in Y),'exact,',sum(x['destroyed'] for x in Y),'destroyed')
t=collections.defaultdict(lambda:[0,0])
for x in C: t[kinds.get(x['id'],'')][0]+=x['right']; t[kinds.get(x['id'],'')][1]+=1
by=[f'{k} {a}/{b}' for k,(a,b) in sorted(t.items(),key=lambda q:q[1][0]/q[1][1]) if b>=20]
if by: print('   ',', '.join(by))
P
echo "$(date +%H:%M:%S) MEASURED $(basename "$O")"
