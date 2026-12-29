#!/bin/bash
# words.sh ROWS_FOLDER PACKS_FOLDER LANES: words.mjs for every file of rows, beside its pack, with the settings the pack was made with.
cd "$(dirname "$0")/../../.."; export F=$1 T=$2 WEBMEET_ACK=1 WEBMEET_ORDERED=1 WEBMEET_NOMINAL_SPANS=1 WEBMEET_COMPOSE_KNOWLEDGE=1 WEBMEET_COMMITTED_HISTORY=1 WEBMEET_EXECUTION=$(cat $2/execution.txt) WEBMEET_SHOWN=$PWD/$2/shown-words.json; [ -n "${WEBMEET_CHUNKER:-}" ] && export WEBMEET_CHUNKER; [ -n "${WEBMEET_GROUNDED:-}" ] && export WEBMEET_GROUNDED
one(){ NODE_OPTIONS="--import $PWD/tools/simulation/starts162/hooks.mjs" nice node tools/simulation/vsa-calls/words.mjs < $F/rows-$1.jsonl > $T/pack-$1/words.jsonl.part && mv $T/pack-$1/words.jsonl.part $T/pack-$1/words.jsonl || echo "lane $1 failed"; }
export -f one; ls $F/rows-*.jsonl | sed 's/.*rows-\([0-9]*\).jsonl/\1/' | xargs -P $3 -I{} bash -c 'one {}'
echo "$T: $(cat $T/pack-*/words.jsonl | wc -l) rows, errors $(cat $T/pack-*/words.jsonl | grep -c '^{"id":[^{]*,"error":'), $(date +%H:%M:%S)"
