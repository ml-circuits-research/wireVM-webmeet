#!/bin/bash
# measure.sh NAME MODEL [lanes]     one of the three models on the sets on which wireVSS is measured
#
# MODEL is an archive of wireVSS or toolVSS (.zip), or the .json of export.py for the language model. For that one the
# server of llama.cpp must run: serve.sh starts it on the graphics card, measures and stops it again.
# The same scripts as in runs/v36/measure.sh, through hooks.mjs: the calls run in the real tools and the drawing that
# results is compared. Writes only below runs/compare/m/NAME. lanes: processes at a time, 4 if not given.
#   whole drawings   1,049 requests of five sets            edits        300 changes to a drawing
#   negations        89 messages that rule something out    rare         325 of operations that data long lacked, and
#   impossible       40 that no tool can do                              the ordinary messages beside them
#   kept out         1,918 messages of round 15, never trained
# HOOKS=chunker-hooks.mjs WEBMEET_CHUNKER=weights.sc.gz: textVSA on the wires of syntacticChunker, without a reader.
set -u; cd "$(dirname "$0")/../../.."; export OMP_NUM_THREADS=1
N=$1; A=$(realpath "$2"); L=${3:-4}; O=$PWD/runs/compare/m/$N; D=tools/simulation/starts162; . $D/home.sh
OPS=${OPS:-runs/compare/sets}   # held-0..3.jsonl and outside-rows.jsonl of round 14: they have no home yet
[ -e "$O" ] && { echo "$O exists"; exit 1; }; mkdir -p "$O"; export COMPARE_LOG=$O/calls
H="nice -n 10 node --import ./tools/simulation/compare3/${HOOKS:-hooks.mjs}"; began=$(date +%s)
tasks(){
  for s in taught-phrasings graph-requests references turns heldout-wordings; do for i in $(seq 0 $((L-1))); do echo "$D/evaluate.mjs $A $CASES/$s.jsonl $O/$s.$i.json split $i $L"; done; done
  for i in $(seq 0 $((L-1))); do echo "$D/regress.mjs $A edits $O/edits.$i.json split $i $L"; done
  echo "$D/negated.mjs $A ../nlu-demo/benchmarks/webmeet/cases/context/negation8/dev.jsonl $O/negated.json"
  for i in 0 1 2 3; do echo "$D/messages.mjs $OPS/held-$i.jsonl $O/held-$i.json $A"; done
  echo "$D/messages.mjs $OPS/outside-rows.jsonl $O/outside.json $A"
  for i in 0 1 2 3 4 5 6 7; do echo "$D/messages.mjs runs/v36/ends-$i.jsonl $O/ends-$i.json $A"; done
}
tasks | xargs -P "$L" -I{} sh -c "$H {} >> $O/log.txt 2>&1 < /dev/null || echo 'failed: {}' >> $O/failed.txt"
echo "seconds $(($(date +%s)-began)), $L at a time"; [ -f "$O/failed.txt" ] && cat "$O/failed.txt"
python3 tools/simulation/compare3/table.py "$O"
