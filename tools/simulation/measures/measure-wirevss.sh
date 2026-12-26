#!/bin/bash
# measure.sh NAME ARCHIVE(13): the archive under version 18 on the sets, the fast checks and the two new evaluation sets.
cd /home/salboaie/work/sopworlds/wireVM-webmeet; S=/tmp/claude-1000/s/004332530541/scratchpad; N=$1; A=runs/v36/m/$N.zip; mkdir -p runs/v36/m
cp $2 $A; cp ${2%.zip}.json ${A%.zip}.json
($S/measure-all.sh $A runs/v36/m/$N > runs/v36/m/$N.txt 2>&1) & ($S/fast.sh $A runs/v36/m/$N-fast > runs/v36/m/$N-fast.txt 2>&1) & wait
echo "=== $N under 18"; cut -c1-230 runs/v36/m/$N-fast.txt | head -5; grep "^negated " runs/v36/m/$N.txt | cut -c1-80
python3 - runs/v36/m/$N <<'P'
import json,sys
S=['taught-phrasings','graph-requests','references','turns','heldout-wordings','edits']
def ex(run):
    return {(s,r['id']):(bool(r.get('exact')),bool(r.get('lostNode')),any(x['type']=='tool.draw-delete' for x in r.get('calls') or [])) for s in S for r in json.load(open(f'{run}/sets/{s}.json'))['rows']}
n=ex(sys.argv[1])
w=[v for q,v in n.items() if q[0]!='edits'];print('whole',sum(v[0] for v in w),'of 1049 | edits',sum(v[0] for q,v in n.items() if q[0]=='edits'),'of 300 | node lost',sum(v[1] for v in w),'by a deletion',sum(v[1] and v[2] for v in w))
P
$S/ops/held.sh v36-$N $A; $S/ops/outside.sh v36-$N $A; date +%H:%M:%S
runs/v36/ends.sh $N $A
