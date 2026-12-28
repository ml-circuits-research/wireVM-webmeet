#!/bin/bash
# rows-chunker.sh OUT PROCS [WEIGHTS]: build, re-encode and pack all textVSA training rows in syntacticChunker mode
# (no syntax reader anywhere) into version folder OUT (e.g. runs/v42), in resumable lanes, printing counts of what
# was left out and why.
#
# Usage:
#   bash tools/simulation/starts162/rows-chunker.sh runs/v42 16 [models/textVSA/weights/chunker-i8.sc.gz]
#
# Optional env overrides (used for partial / sample runs):
#   WEBMEET_EXECUTION=20       execution version
#   SKIP_CHECK=0               set 1 to skip check-batch.py
#   FULL_COPIES=5              name versions per written conversation (full)
#   FULL_LANES=64              lanes for written conversations (full)
#   ONLY_FULL_LANES=""         space-separated subset of full lanes (e.g. "0")
#   ABSENT_COPIES=2            name versions for absent requests
#   ABSENT_LANES=8             lanes for absent requests
#   ONLY_ABSENT_LANES=""       space-separated subset of absent lanes (e.g. "0")
#   MAX_OLD_ROWS=""            cap non-replaced input rows per non-conversation folder (e.g. 2000)
set -euo pipefail
cd "$(dirname "$0")/../../.."
D=tools/simulation/starts162
. $D/home.sh

OUT=${1:?usage: rows-chunker.sh OUT PROCS [WEIGHTS]}
PROCS=${2:?usage: rows-chunker.sh OUT PROCS [WEIGHTS]}
WEIGHTS=${3:-models/textVSA/weights/chunker-i8.sc.gz}
[ -f "$WEIGHTS" ] || { echo "Missing chunker weights: $WEIGHTS" >&2; exit 1; }

export BATCH CASES
export WEBMEET_EXECUTION=${WEBMEET_EXECUTION:-20}
export WEBMEET_CHUNKER=$(realpath "$WEIGHTS")
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 TOKENIZERS_PARALLELISM=false

FULL_COPIES=${FULL_COPIES:-5}
FULL_LANES=${FULL_LANES:-64}
ABSENT_COPIES=${ABSENT_COPIES:-2}
ABSENT_LANES=${ABSENT_LANES:-8}

mkdir -p "$OUT" "$OUT/packs"
export WEBMEET_SHOWN=$PWD/$OUT/shown-words.json
: > "$OUT/replaced.txt"

say(){ echo "$(date +%H:%M:%S) $*"; }
t0=$(date +%s)

if [ "${SKIP_CHECK:-0}" != 1 ]; then
  say "checking batch against cases"
  nice -n 10 python3 tools/check-batch.py "$BATCH" "$CASES"
fi

if [ ! -f "$WEBMEET_SHOWN" ]; then
  say "writing $WEBMEET_SHOWN"
  nice -n 10 node $D/shown-words.mjs --write "$WEBMEET_SHOWN"
fi
say "tools $(git log --format=%h -1) weights $(basename "$WEBMEET_CHUNKER") procs $PROCS out $OUT"

# 1. Written conversations (full)
t_full=$(date +%s)
say "stage 1/4: build full (copies=$FULL_COPIES lanes=$FULL_LANES only=${ONLY_FULL_LANES:-all})"
SKIP_CHECK=1 ONLY_LANES="${ONLY_FULL_LANES:-}" $D/build.sh "$OUT/full" "$FULL_COPIES" "$PROCS" "$FULL_LANES"
say "stage 1/4 done in $(($(date +%s)-t_full))s"

# 2. Absent requests (absent)
t_abs=$(date +%s)
say "stage 2/4: build absent (copies=$ABSENT_COPIES lanes=$ABSENT_LANES only=${ONLY_ABSENT_LANES:-all})"
SKIP_CHECK=1 FRAMES=absent ONLY_LANES="${ONLY_ABSENT_LANES:-}" $D/build.sh "$OUT/absent" "$ABSENT_COPIES" "$PROCS" "$ABSENT_LANES"
say "stage 2/4 done in $(($(date +%s)-t_abs))s"

# 3. Non-conversation folders re-encoded from text in chunker mode (with courtesy upgrade)
t_old=$(date +%s)
say "stage 3/4: reread non-conversation folders (cap=${MAX_OLD_ROWS:-all})"
reread_folder(){
  local name=$1 src=$2 repl=${3:-/dev/null}
  local dst="$OUT/$name"
  mkdir -p "$dst"
  local lanes=()
  for f in "$src"/rows-*.jsonl; do
    local base=$(basename "$f")
    lanes+=("${base#rows-}")
  done
  local ids=()
  for l in "${lanes[@]}"; do ids+=("${l%.jsonl}"); done
  # Sort numerically
  mapfile -t ids < <(printf '%s\n' "${ids[@]}" | sort -n)
  local n=${#ids[@]}
  local jobs=()
  for idx in "${!ids[@]}"; do
    local i=${ids[$idx]} lim=""
    if [ -n "${MAX_OLD_ROWS:-}" ]; then
      local q=$((MAX_OLD_ROWS / n)) rem=$((MAX_OLD_ROWS % n))
      lim=$((q + (idx < rem ? 1 : 0)))
      [ "$lim" -eq 0 ] && continue
    fi
    jobs+=("$i:$lim")
  done
  export RR_SRC=$src RR_DST=$dst RR_REPL=$repl
  one_rr(){
    local spec=$1
    local i=${spec%%:*} lim=${spec#*:}
    [ -e "$RR_DST/done-$i" ] && return
    rm -f "$RR_DST/rows-$i.jsonl" "$RR_DST/skipped-$i.jsonl"
    if nice -n 10 node --import ./tools/simulation/starts162/hooks.mjs tools/simulation/starts162/reread-chunker.mjs \
        "$RR_SRC/rows-$i.jsonl" "$RR_DST/rows-$i.jsonl" "$RR_DST/skipped-$i.jsonl" "$RR_REPL" "$lim" \
        > "$RR_DST/reread-$i.log" 2>&1 < /dev/null; then
      touch "$RR_DST/done-$i"
    else
      echo "reread $RR_DST lane $i failed: $(tail -1 "$RR_DST/reread-$i.log" | cut -c1-250)" >&2
      return 1
    fi
  }
  export -f one_rr
  local tf=$(date +%s)
  printf '%s\n' "${jobs[@]}" | xargs -P "$PROCS" -I{} bash -c 'one_rr "$1"' _ {}
  local dt=$(($(date +%s)-tf))
  python3 - "$name" "$dst" "$dt" <<'PY'
import glob, json, sys
from collections import Counter
name, dst, dt = sys.argv[1], sys.argv[2], int(sys.argv[3])
tot = Counter(); reasons = Counter(); courtesy = Counter()
for p in sorted(glob.glob(f'{dst}/reread-*.log')):
    lines = [l for l in open(p) if l.strip()]
    if not lines: continue
    d = json.loads(lines[-1])
    for k in ('in','replaced','kept','dropped'): tot[k] += d.get(k, 0)
    reasons.update(d.get('reasons', {}))
    courtesy.update(d.get('courtesy', {}))
print(f'  {name:13s} ({dt:3d}s): in={tot["in"]} replaced={tot["replaced"]} kept={tot["kept"]} dropped={tot["dropped"]} courtesy={dict(courtesy)} reasons={dict(reasons.most_common(6))}')
PY
}

reread_folder repaired runs/v40/repaired /dev/null
reread_folder remarks-back runs/v39/remarks-back /dev/null
reread_folder know runs/v38/know/rows /dev/null
reread_folder old-back runs/v39/old-back /dev/null
reread_folder old runs/allk2 runs/v38/replaced.txt
say "stage 3/4 done in $(($(date +%s)-t_old))s"

# 4. Pack all 7 folders and build said.npz (resumable per lane)
t_pack=$(date +%s)
say "stage 4/4: pack all folders + said.npz"
P=$OUT/packs
rm -f "$OUT/list.txt"
for name in absent repaired remarks-back full know old-back old; do
  src="$OUT/$name"
  dst="$P/$name"
  tf=$(date +%s)
  $D/repack.sh "$src" "$dst" "$PROCS" /dev/null > "$P/$name.log" 2>&1
  if grep -q "failed" "$P/$name.log"; then
    say "ERROR: packing $name failed:"
    grep "failed" "$P/$name.log" | head -n 5
    exit 1
  fi
  nonempty=$(find "$src" -maxdepth 1 -name 'rows-*.jsonl' -size +0c | wc -l)
  packed=$(ls "$dst"/pack-*/links.npz 2>/dev/null | wc -l)
  [ "$packed" = "$nonempty" ] || { say "ERROR: $name packed $packed of $nonempty"; exit 1; }
  # Build said.npz for packs that don't have it yet
  need_said=()
  for pd in "$dst"/pack-*/; do
    [ -e "${pd}said.npz" ] || need_said+=("$pd")
  done
  if [ "${#need_said[@]}" -gt 0 ]; then
    printf '%s\n' "${need_said[@]}" | xargs -P "$PROCS" -n 2 nice -n 10 "$HOME/nlp-venv/bin/python" $D/textvsa.py > "$P/$name-said.log" 2>&1
  fi
  said_n=$(ls "$dst"/pack-*/said.npz 2>/dev/null | wc -l)
  [ "$said_n" = "$packed" ] || { say "ERROR: $name said.npz $said_n of $packed"; exit 1; }
  refused=$({ cat "$dst"/pack-*/input4.skipped.jsonl 2>/dev/null || true; } | wc -l)
  dt=$(($(date +%s)-tf))
  echo "$dst" >> "$OUT/list.txt"
  python3 - "$name" "$dst" "$refused" "$dt" <<'PY'
import glob, json, sys
name, dst, refused, dt = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
rows = bw = lost = 0
for p in sorted(glob.glob(f'{dst}/pack-*/said.json')):
    d = json.loads(open(p).read())
    rows += d['rows']; bw += len(d['withoutWords']); lost += d['textsNotFound']
print(f'  pack {name:13s} ({dt:3d}s): packs={len(glob.glob(f"{dst}/pack-*/said.npz"))} rows={rows} packRefused={refused} withoutWords={bw} textsNotFound={lost}')
PY
done
cp "$OUT/list.txt" "$OUT/folders.txt"
cp "$OUT/list.txt" "$OUT/all.txt"

# Print combined build drop summary for full and absent
python3 - "$OUT" <<'PY'
import glob, json, sys
from collections import Counter
out = sys.argv[1]
for name in ('full', 'absent'):
    rows = 0; c = Counter()
    for p in sorted(glob.glob(f'{out}/{name}/build-*.log')):
        txt = open(p).read()
        i = txt.rfind('\n{')
        if i < 0 and txt.startswith('{'): i = 0
        if i < 0: continue
        d = json.loads(txt[i:])
        rows += d.get('rows', 0); c.update(d.get('counts', {}))
    skips = {k: v for k, v in c.most_common() if ': ' in k or k in ('unread','part without a task','family too small','a step back over a message in parts')}
    kept = {k: v for k, v in c.items() if k in ('whole','split','message whole','message split','remark part')}
    print(f'summary {name:7s}: rows={rows} kept={kept} topSkips={dict(list(skips.items())[:10])}')
PY

say "stage 4/4 done in $(($(date +%s)-t_pack))s; total $(($(date +%s)-t0))s; free $(df -BG --output=avail . | tail -1)"
echo "READY $OUT"
