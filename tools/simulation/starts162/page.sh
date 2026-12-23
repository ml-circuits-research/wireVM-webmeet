#!/bin/bash
# page.sh WEIGHTS.zip OUT_PREFIX: one archive on the path of the page, with the splitter of FOLDER/cutter.json if CUTTER is set
# and the new tool rules on. Taught wordings with new names, new drawing requests, changes to a prepared drawing.
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; . $D/home.sh
export NAMES=whole PAIRS=all REUSE=1
bash $D/evaluate.sh $1 $CASES/taught-phrasings.jsonl $2-taught > $2-taught.txt 2>&1 &
bash $D/evaluate.sh $1 edits $2-modifying > $2-modifying.txt 2>&1 &
wait
bash $D/evaluate.sh $1 $CASES/graph-requests.jsonl $2-drawing > $2-drawing.txt 2>&1
[ ! -e $CASES/references.jsonl ] || bash $D/evaluate.sh $1 $CASES/references.jsonl $2-references > $2-references.txt 2>&1
for x in taught modifying drawing references; do [ -e $2-$x.txt ] || continue; echo "$x: $(grep -h "^ALL\|failed" $2-$x.txt | tr -s ' ' | cut -d' ' -f1-3)"; done; grep "blank-graph" $2-drawing.txt | tr -s ' ' | cut -d' ' -f1-3
