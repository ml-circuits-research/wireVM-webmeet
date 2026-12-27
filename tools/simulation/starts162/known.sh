#!/bin/bash
# known.sh ARCHIVE.zip OUT_PREFIX [LANES]: known.mjs on the kept-apart questions of batch knowledge163, and a table.
cd "$(dirname "$0")/../../.."; C=${CASES_FILE:-../nlu-demo/benchmarks/webmeet/cases/context/knowledge163/heldout.jsonl}; T=../sop-llm-dataset/datasets/common/simulation/batches/knowledge163/terms.json
L=${3:-${LANES:-6}}; H=${HOOKS:-./tools/simulation/starts162/hooks.mjs}
rm -f "$2"-*.json; for i in $(seq 0 $((L-1))); do nice -n "${NICE:-0}" node --import "$H" tools/simulation/starts162/known.mjs "$1" "$C" "$T" "$2-$i.json" $i $L < /dev/null & done; wait
python3 - "$2" <<'P'
import json,glob,sys,collections
R=[r for f in sorted(glob.glob(sys.argv[1]+'-*.json')) for r in json.load(open(f))['rows']];K=collections.defaultdict(collections.Counter)
for r in R:
    g='about' if r['kind']=='about' else 'unknown' if r['kind']=='unknown' else 'one field'
    K[g][r['result']]+=1;K['all'][r['result']]+=1
for g in('one field','about','unknown','all'):n=sum(K[g].values());print(g.ljust(10),n,' '.join(f"{k} {v} ({100*v//max(n,1)}%)" for k,v in K[g].most_common()))
P
