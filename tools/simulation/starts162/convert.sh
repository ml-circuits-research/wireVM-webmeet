#!/bin/bash
# convert.sh OUT_FOLDER: the conversations of the earlier profile pipelines, the rows of personal facts and the
# interrupted answers, as rows
# of today: one row a taught turn, read again by the reader of the page, checked for the version of execution in
# WEBMEET_EXECUTION (20 if not set). One process a source. OUT_FOLDER/NAME.kept.jsonl are the rows that pack.
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; . $D/home.sh; O=$1; mkdir -p $O
export WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-20} OMP_NUM_THREADS=1
B=$(dirname $BATCH)
one(){ # one NAME ROWS.jsonl: read again and checked in eight parts at once, put together in the order of the rows
  split -n l/8 -d $2 $O/$1.part.
  for part in $O/$1.part.0?; do (
    node --import ./$D/hooks.mjs $D/reread.mjs $part $part.read > $part.read.log 2>&1
    ~/nlp-venv/bin/python -B $D/packable.py $part.read $part.kept $part.rejected > $part.check.log 2>&1 ) & done; wait
  cat $O/$1.part.0?.read > $O/$1.read.jsonl; cat $O/$1.part.0?.kept > $O/$1.kept.jsonl; cat $O/$1.part.0?.rejected > $O/$1.rejected.jsonl
  for part in $O/$1.part.0?; do for f in $part $part.read $part.kept $part.rejected $part.read.log $part.check.log; do [ ! -e $f ] || unlink $f; done; done
  echo "$1: rows $(wc -l < $2) | read again $(wc -l < $O/$1.read.jsonl) | pack $(wc -l < $O/$1.kept.jsonl)"
}
# ONLY=NAME converts one source again, for example ONLY=conversationPlans38-returns or ONLY=interrupted39.
wanted(){ [ -z "$ONLY" ] || [ "$ONLY" = "$1" ]; }
for s in conversationPlans38/flows conversationPlans38/infer conversationPlans38/knowledge conversationPlans38/multi conversationPlans38/multiFill conversationPlans38/multiShort conversationPlans38/neutral conversationPlans38/observe conversationPlans38/refusal conversationPlans38/returns conversationPlans38/supplement response48/entry response48/infer response48/neutral response48/refusal; do
  n=${s/\//-}; wanted $n || continue
  ( node $D/records-to-rows.mjs $B/$s/records.jsonl.gz $O/$n.rows.jsonl > $O/$n.rows.log 2>&1 && one $n $O/$n.rows.jsonl || echo "$n failed: $(tail -1 $O/$n.rows.log | cut -c1-120)" ) &
done
# The rows of personal facts are already one line a request.
! wanted factsPlans38 || ( gunzip -c $B/factsPlans38/accepted.jsonl.gz > $O/factsPlans38.rows.jsonl && one factsPlans38 $O/factsPlans38.rows.jsonl ) &
wait
# An answer to a profile question after a request to draw came between: put together from the conversations above.
! wanted interrupted39 || { node $D/interrupted-to-rows.mjs $O/interrupted39.rows.jsonl > $O/interrupted39.rows.log 2>&1 && one interrupted39 $O/interrupted39.rows.jsonl; }
