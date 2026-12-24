#!/bin/bash
# convert.sh OUT_FOLDER: the conversations of the earlier profile pipelines and the rows of personal facts, as rows
# of today: one row a taught turn, read again by the reader of the page, checked for the version of execution in
# WEBMEET_EXECUTION (5 if not set). One process a source. OUT_FOLDER/NAME.kept.jsonl are the rows that pack.
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; . $D/home.sh; O=$1; mkdir -p $O
export WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-5} OMP_NUM_THREADS=1
B=$(dirname $BATCH)
one(){ # one NAME ROWS.jsonl
  node --import ./$D/hooks.mjs $D/reread.mjs $2 $O/$1.read.jsonl > $O/$1.read.log 2>&1
  ~/nlp-venv/bin/python -B $D/packable.py $O/$1.read.jsonl $O/$1.kept.jsonl $O/$1.rejected.jsonl > $O/$1.check.log 2>&1
  echo "$1: rows $(wc -l < $2) | read again $(wc -l < $O/$1.read.jsonl) | pack $(wc -l < $O/$1.kept.jsonl)"
}
for s in conversationPlans38/flows conversationPlans38/infer conversationPlans38/knowledge conversationPlans38/multi conversationPlans38/multiFill conversationPlans38/multiShort conversationPlans38/neutral conversationPlans38/observe conversationPlans38/refusal conversationPlans38/returns conversationPlans38/supplement response48/entry response48/infer response48/neutral response48/refusal; do
  n=${s/\//-}
  ( node $D/records-to-rows.mjs $B/$s/records.jsonl.gz $O/$n.rows.jsonl > $O/$n.rows.log 2>&1 && one $n $O/$n.rows.jsonl || echo "$n failed: $(tail -1 $O/$n.rows.log | cut -c1-120)" ) &
done
( one factsPlans38 $B/factsPlans38/accepted.jsonl.gz ) &
wait
