#!/bin/bash
# measure-all.sh ARCHIVE.zip OUT_FOLDER: every loader-path measure of a fit, the replay stories first.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; A=$(realpath "$1"); O=$2; mkdir -p $O
. tools/simulation/starts162/home.sh; C=../nlu-demo/benchmarks/webmeet/cases/context; H="node --import ./tools/simulation/starts162/hooks.mjs"; D=tools/simulation/starts162
(timeout 500 $H $D/stories.mjs $A ../nlu-demo/scripts/starts162/demos.json $O/stories.json > $O/stories.txt 2>&1) &
(QUESTION=1 timeout 500 $H $D/stories.mjs $A ../nlu-demo/scripts/starts162/demos.json $O/stories-q.json > $O/stories-q.txt 2>&1) &
(timeout 700 $H $D/appended.mjs $A $C/appended8/dev.jsonl $O/appended.json 2>&1 | tail -1 > $O/appended.txt) &
(QUESTION=1 timeout 700 $H $D/appended.mjs $A $C/appended8/dev.jsonl $O/appended-q.json 2>&1 | tail -1 > $O/appended-q.txt) &
(timeout 700 $H $D/negated.mjs $A $C/negation8/dev.jsonl $O/negated.json 2>&1 | tail -1 > $O/negated.txt) &
(QUESTION=1 timeout 700 $H $D/negated.mjs $A $C/negation8/dev.jsonl $O/negated-q.json 2>&1 | tail -1 > $O/negated-q.txt) &
bash $D/sets.sh $A $O/sets > $O/sets.txt 2>&1
wait
echo "STORIES   $(head -1 $O/stories.txt | cut -c1-230)"
echo "STORIES Q $(head -1 $O/stories-q.txt | cut -c1-230)"
echo "SETS      $(cat $O/sets.txt | tr '\n' ' ')"
for s in taught-phrasings graph-requests references turns heldout-wordings; do python3 ../nlu-demo/benchmarks/webmeet/scripts/context/starts162/steps.py $CASES/$s.jsonl x=$O/sets/$s.json 2>&1 | sed -n 3p | cut -c1-100; done
python3 ../nlu-demo/benchmarks/webmeet/scripts/context/starts162/steps.py - x=$O/sets/edits.json 2>&1 | sed -n 3p | cut -c1-100
python3 /tmp/claude-1000/s/004332530541/scratchpad/kinds.py x=$O/sets 2>&1 | grep "all five" | cut -c1-200
echo "APPENDED   $(cat $O/appended.txt | cut -c1-520)"
echo "APPENDED Q $(cat $O/appended-q.txt | cut -c1-520)"
for f in negated negated-q; do python3 -c "
import json
d=json.loads(open('$O/$f.txt').read());print('$f',d['all'],{k:(v['exact'],v['excluded'],v['cases']) for k,v in d.items() if k!='all'})"; done
