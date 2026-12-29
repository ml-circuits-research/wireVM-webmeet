#!/bin/bash
# pack.sh RUN SPEC LANES: pack every folder in SPEC (lines of "ROWS_DIR NAME [LEFT_OUT]") via repack.sh, write RUN/list.txt,
# and when WORDS=1 (default 1) also extract words and build said.npz for textVSA. Env: WEBMEET_EXECUTION (20), WEBMEET_SHOWN.
set -euo pipefail
cd "$(dirname "$0")/../../.."
R=$1; SPEC=$2; L=$3; P=$R/packs; D=tools/simulation/starts162
say(){ echo "$(date +%H:%M:%S) $*"; }
export WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-20} OMP_NUM_THREADS=1
export WEBMEET_SHOWN=${WEBMEET_SHOWN:-$PWD/$R/shown-words.json}
[ -n "${WEBMEET_CHUNKER:-}" ] && export WEBMEET_CHUNKER
[ -n "${WEBMEET_GROUNDED:-}" ] && export WEBMEET_GROUNDED
mkdir -p "$P"
[ -f "$WEBMEET_SHOWN" ] || node $D/shown-words.mjs --write "$WEBMEET_SHOWN"
say "tools $(git log --format=%h -1)"
rm -f "$R/list.txt"
rows=(); names=()
while read -r src name left _; do
  [ -z "${src:-}" ] || [ "${src#\#}" != "$src" ] && continue
  $D/repack.sh "$src" "$P/$name" "$L" "${left:-}" > "$P/$name.log" 2>&1
  if grep -q "failed" "$P/$name.log"; then say "a lane of $name failed"; exit 1; fi
  [ "$(ls "$P/$name"/pack-*/links.npz | wc -l)" = "$(ls "$src"/rows-*.jsonl | wc -l)" ] || { say "packs of $name missing"; exit 1; }
  say "$name packed, refused $(cat "$P/$name"/pack-*/input4.skipped.jsonl 2>/dev/null | wc -l)"
  echo "$P/$name" >> "$R/list.txt"
  rows+=("$src"); names+=("$name")
done < "$SPEC"
say "free $(df -BG --output=avail . | tail -1)"; echo PACKED
if [ "${WORDS:-1}" = 1 ]; then
  for i in "${!names[@]}"; do
    if [ "$(ls "$P/${names[$i]}"/pack-*/words.jsonl 2>/dev/null | wc -l)" != "$(ls "$P/${names[$i]}"/pack-*/links.npz 2>/dev/null | wc -l)" ]; then
      tools/simulation/vsa-calls/words.sh "${rows[$i]}" "$P/${names[$i]}" "$L" < /dev/null
    fi
    ls -d "$P/${names[$i]}"/pack-*/ | OMP_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false xargs -P "$L" -n 2 nice -n 10 "$HOME/nlp-venv/bin/python" $D/textvsa.py 2>&1 \
      | grep "^pack-\|Error" | awk -v f="${names[$i]}" '/Error/{print; next} {r+=$2;b+=$3;l+=$4;n++} END{print f,n,"packs",r,"rows",b,"without words",l,"texts not found"}'
  done
  [ "$(ls "$P"/*/pack-*/said.npz | wc -l)" = "$(ls "$P"/*/pack-*/links.npz | wc -l)" ] && echo "SAID $(date +%H:%M:%S)"
fi
