#!/bin/bash
# probes.sh ARCHIVE OUT [LANES] [LIMIT]: measure one policy on the 27 December probe sets:
# 80 pairs of a remark and a request (starts162/remark-pairs.jsonl via evaluate.sh),
# 45 nodes told by place and 16 deletions with an exception (kept162/probes.jsonl via said-wires.mjs).
# LANES defaults to 4; LIMIT defaults to 0 (all cases per set). Optional env: NICE (15).
# HOOKS=chunker-hooks.mjs WEBMEET_CHUNKER=weights.sc.gz: textVSA without a reader.
set -euo pipefail; HK=$(basename "${HOOKS:-hooks.mjs}")
cd "$(dirname "$0")/../../.."; export OMP_NUM_THREADS=1
A=$(realpath "$1"); O=$(mkdir -p "$2" && realpath "$2"); L=${3:-4}; LIMIT=${4:-0}; NICE=${NICE:-15}
D=tools/simulation/starts162; C3=tools/simulation/compare3
RP=../nlu-demo/benchmarks/webmeet/cases/context/starts162/remark-pairs.jsonl
PR=../nlu-demo/benchmarks/webmeet/cases/context/kept162/probes.jsonl
H="nice -n $NICE node --import ./$C3/$HK"
TMP=$O/.tmp; mkdir -p "$TMP"; trap 'rm -rf "$TMP"' EXIT
# 1. Remark pairs via starts162/evaluate.sh
RP_IN=$RP
if [ "$LIMIT" -gt 0 ]; then head -n "$LIMIT" "$RP" > "$TMP/remark-pairs.jsonl"; RP_IN=$TMP/remark-pairs.jsonl; fi
rm -f "$O/remarks.json"
HOOKS=./$C3/$HK LANES=$L NICE=$NICE bash $D/evaluate.sh "$A" "$RP_IN" "$O/remarks" split > "$O/remarks.log" 2>&1 < /dev/null
# 2. Split probes.jsonl (place and all-but-one) into LANES shards and run said-wires.mjs
python3 - "$PR" "$TMP" "$L" "$LIMIT" <<'P'
import json,sys
pr,tmp,L,lim=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
rows=[json.loads(l) for l in open(pr) if l.strip()]
for tag,s in (('place','place'),('except','all-but-one')):
    sub=[r for r in rows if r.get('set')==s]
    if lim>0: sub=sub[:lim]
    shards=[[] for _ in range(L)]
    for i,r in enumerate(sub): shards[i%L].append(json.dumps(r,ensure_ascii=False)+'\n')
    for i,sh in enumerate(shards):
        if sh: open(f'{tmp}/{tag}-{i}.jsonl','w').writelines(sh)
P
(for f in "$TMP"/place-*.jsonl "$TMP"/except-*.jsonl; do
  [ -e "$f" ] || continue; b=$(basename "$f" .jsonl)
  echo "$C3/said-wires.mjs $A $f $O/$b.json"
done) | xargs -P "$L" -I{} sh -c "timeout 280 $H {} >> $O/probes.log 2>&1 < /dev/null || echo 'failed: {}' | cut -c1-120"
python3 - "$O" "$RP" <<'P'
import json,glob,sys,collections
o,rp=sys.argv[1],sys.argv[2]
cases={r['id']:r for r in map(json.loads,open(rp))}
k=collections.defaultdict(lambda:[0,0]); kind=collections.defaultdict(lambda:[0,0])
for r in json.load(open(f'{o}/remarks.json'))['rows']:
    q=cases[r['id']]; k[q['group']][1]+=1; k[q['group']][0]+=bool(r['exact'])
    if q['group']=='remark': kind[q['kind']][1]+=1; kind[q['kind']][0]+=bool(r['exact'])
print('pairs',dict(k),'remarks by kind',{a:f'{x}/{y}' for a,(x,y) in kind.items()})
lost=done=tot=0
for f in sorted(glob.glob(f'{o}/except-*.json')):
    for r in json.load(open(f)):
        tot+=1; keep=r.get('wanted') or [x for x in r['nodes'] if x in r['say']]
        bad=any(x not in r['after'] for x in keep); lost+=bad
        done+=not bad and (len(r['after'])==len(keep) or 'red' in r['reply'])
print(f'deletions with an exception: the node is lost in {lost} of {tot}, done in {done}')
P
python3 $C3/place-check.py "$O"/place-*.json | tail -1 | sed 's/^/told by place: /'
