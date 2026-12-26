#!/bin/bash
# kept.sh NAME MODEL [LANES]: any of the models on the 202 questions of fact and the 457 kept-out messages of round 17.
cd /home/salboaie/work/sopworlds/wireVM-compare; export OMP_NUM_THREADS=1; N=$1; A=$(realpath $2); L=${3:-10}; O=$PWD/runs/compare/kept/$N; mkdir -p $O; export COMPARE_LOG=$O/calls
C=../nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl; T=../sop-llm-dataset/datasets/common/simulation/batches/knowledge163/terms.json; D=tools/simulation/starts162
H="node --import ./tools/simulation/compare3/hooks.mjs"
(for i in 0 1 2 3 4 5; do echo "$D/known.mjs $A $C $T $O/known-$i.json $i 6"; done; for i in $(seq 0 11); do echo "$D/messages.mjs runs/v38/kept17/rows-$i.jsonl $O/r17-$i.json $A"; done) | xargs -P $L -I{} sh -c "$H {} >> $O/log.txt 2>&1 < /dev/null || echo 'failed: {}' | cut -c1-120"
python3 - $O <<'P'
import json,glob,sys,collections
o=sys.argv[1];K=collections.Counter(r['result'] for f in glob.glob(o+'/known-?.json') for r in json.load(open(f))['rows']);print('questions of fact',sum(K.values()),dict(K))
X=[x for f in glob.glob(o+'/r17-*.json') for v in json.load(open(f)).values() for x in v['rows']];print('round 17',sum(x['right'] for x in X),'of',len(X),'destroyed',sum(x['destroyed'] for x in X))
P
