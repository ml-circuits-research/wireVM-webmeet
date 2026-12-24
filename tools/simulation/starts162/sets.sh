#!/bin/bash
# sets.sh WEIGHTS.zip OUT_FOLDER: one archive on the loader path over the five sets of cases with a final drawing
# and the 300 changes to a prepared drawing. One table per set in OUT_FOLDER, named by the set.
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; . $D/home.sh; mkdir -p "$2"
for s in taught-phrasings graph-requests references turns heldout-wordings; do
  bash $D/evaluate.sh "$1" $CASES/$s.jsonl "$2/$s" > "$2/$s.txt" 2>&1
done
bash $D/evaluate.sh "$1" edits "$2/edits" > "$2/edits.txt" 2>&1
for s in taught-phrasings graph-requests references turns heldout-wordings edits; do echo "$s: $(grep -h "^ALL\|failed" "$2/$s.txt" | tr -s ' ' | cut -d' ' -f1-3)"; done
