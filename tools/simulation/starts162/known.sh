#!/bin/bash
# known.sh ARCHIVE.zip OUT_PREFIX: known.mjs on the kept-apart questions of batch knowledge163, in 6 lanes, and a table.
cd "$(dirname "$0")/../../.."; C=../nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl; T=../sop-llm-dataset/datasets/common/simulation/batches/knowledge163/terms.json
rm -f $2-?.json; for i in 0 1 2 3 4 5; do node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/known.mjs $1 $C $T $2-$i.json $i 6 < /dev/null & done; wait
python3 - $2 <<'P'
import json,glob,sys,collections
R=[r for f in sorted(glob.glob(sys.argv[1]+'-?.json')) for r in json.load(open(f))['rows']];K=collections.defaultdict(collections.Counter)
for r in R:
    g='about' if r['kind']=='about' else 'unknown' if r['kind']=='unknown' else 'one field'
    K[g][r['result']]+=1;K['all'][r['result']]+=1
for g in('one field','about','unknown','all'):n=sum(K[g].values());print(g.ljust(10),n,' '.join(f"{k} {v} ({100*v//max(n,1)}%)" for k,v in K[g].most_common()))
P
