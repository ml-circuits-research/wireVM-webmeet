#!/bin/bash
# build.sh OUT COPIES PROCS [LANES]: build rows with build.mjs across LANES (default 64) using PROCS workers, keeping done lanes.
# Env: FRAMES (comma-separated jsonl, default all $BATCH/authored/*.jsonl; or "absent" to generate absent.jsonl first),
# LABELS ($BATCH/names.jsonl), WEBMEET_EXECUTION (20), WEBMEET_SHOWN (optional), SKIP_CHECK (0).
set -euo pipefail
cd "$(dirname "$0")/../../.."; D=tools/simulation/starts162; . $D/home.sh
OUT=$1; COPIES=$2; PROCS=$3; LANES=${4:-64}
[ "${SKIP_CHECK:-0}" = 1 ] || python3 tools/check-batch.py "$BATCH" "$CASES"
mkdir -p "$OUT"
export BATCH WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-20} OMP_NUM_THREADS=1
[ -n "${WEBMEET_SHOWN:-}" ] && export WEBMEET_SHOWN
[ -n "${WEBMEET_CHUNKER:-}" ] && export WEBMEET_CHUNKER
if [ "${FRAMES:-}" = absent ]; then
  python3 $D/absent.py "$OUT/absent.jsonl" "$BATCH"/authored/conv-*.jsonl | cut -c1-200
  F=$OUT/absent.jsonl
else
  # The overlays name conversations of the whole batch: OVERLAYS=0 for a round that none of them names.
  [ "${OVERLAYS:-1}" = 0 ] || {
  [ -f "$BATCH/overlay/sketch.jsonl" ] && export SKETCH_OVERLAY=$BATCH/overlay/sketch.jsonl
  [ -f "$BATCH/overlay/teller.jsonl" ] && export TELLER_OVERLAY=$BATCH/overlay/teller.jsonl
  [ -f "$BATCH/overlay/courtesy.jsonl" ] && export COURTESY_OVERLAY=$BATCH/overlay/courtesy.jsonl
  :; }
  F=${FRAMES:-$(ls "$BATCH"/authored/*.jsonl | paste -sd,)}
fi
export F OUT COPIES LANES LABELS=${LABELS:-$BATCH/names.jsonl}
one(){
  [ -e "$OUT/done-$1" ] && return
  rm -f "$OUT/rows-$1.jsonl"
  if nice -n 10 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/build.mjs "$F" "$LABELS" "$OUT/rows-$1.jsonl" "$COPIES" "$1" "$LANES" > "$OUT/build-$1.log" 2>&1 < /dev/null; then
    touch "$OUT/done-$1"
  else
    echo "lane $1 failed: $(grep -m1 rror "$OUT/build-$1.log" | cut -c1-250)"
  fi
}
export -f one
if [ -n "${ONLY_LANES:-}" ]; then
  printf '%s\n' $ONLY_LANES | xargs -P "$PROCS" -I{} bash -c 'one {}'
else
  seq 0 $((LANES-1)) | xargs -P "$PROCS" -I{} bash -c 'one {}'
fi
echo "lanes $(ls "$OUT"/done-* 2>/dev/null | wc -l)/$LANES $(git log --format=%h -1) $(date +%H:%M:%S) BUILT"
