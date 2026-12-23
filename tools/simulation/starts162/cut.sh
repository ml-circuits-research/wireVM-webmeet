#!/bin/bash
# cut.sh WEIGHTS.zip OUT_PREFIX: what dividing a message does. The same requests and the same model, with the message
# given whole, divided by the learned splitter of the model's version, by the splitter of the page of 23 December,
# and by the two symbolic divisions of the syntax graph. Prints one table of steps per set of requests.
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; . $D/home.sh; S=../nlu-demo/benchmarks/webmeet/scripts/context/starts162/steps.py
for set in graph-requests taught-phrasings references; do
  for pair in "whole split" "released components" "linked"; do
    for mode in $pair; do [ -e $2-$mode-$set.json ] || bash $D/evaluate.sh $1 $CASES/$set.jsonl $2-$mode-$set $mode > $2-$mode-$set.txt 2>&1 & done; wait
  done
  echo "== $set"; python3 $S $CASES/$set.jsonl $(for mode in whole split released components linked; do echo "$mode=$2-$mode-$set.json"; done)
done
