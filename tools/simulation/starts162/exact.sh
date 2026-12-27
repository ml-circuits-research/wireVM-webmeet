#!/bin/bash
# exact.sh ARCHIVE [N] [ROWS_FOLDER PACKS_FOLDER PACK]: does the page score the tools as the trainer does? On N taught rows, on the processor. To be run on the first
# archive of every fit that changes how a request is read, before the next fit takes the same form. Ends with an error if a score differs by 0.01.
cd "$(dirname "$0")/../../.."; A=$(realpath $1); N=${2:-160}; R=${3:-runs/v40/late}; P=${4:-runs/v40/packs/late}; K=${5:-0}; O=$(mktemp -d); trap 'rm -r "$O"' EXIT
CUDA_VISIBLE_DEVICES= ~/nlp-venv/bin/python -B tools/simulation/starts162/exact.py $P $K $A $O/theirs.json $N > $O/log.txt 2>&1 < /dev/null || { tail -5 $O/log.txt; exit 1; }
head -$((N+N/4)) $R/rows-$K.jsonl > $O/rows.jsonl; node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/exact.mjs $A $O/rows.jsonl $O/theirs.json < /dev/null
