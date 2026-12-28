#!/bin/bash
# fit.sh RUN MODEL NAME PASSES SECONDS LIST RATE [START]: submit a starts162-policy fit through pworker, printing the job id.
# PASSES 0 is a 30-step trial. DRY=1 prints the pworker command without submitting.
# Optional env: SEED (731), REPLACED (RUN/replaced.txt), FORM (none), WIRES (keys), LINKS (none), ORDER (links), SHOWN/LAYERS/SYNTAX/NAMES/COURTESY/CHUNKER/SAID_FROM (none).
set -euo pipefail
cd "$(dirname "$0")/../../.."
export PWORKER_HOME="${PWORKER_HOME:-$(realpath ../.pworker-home)}"
R=$1; M=$2; N=$3; P=$4; S=$5; L=$6; RATE=$7; START=${8:-none}
cmd=(node ../external/Ploinky-Worker/bin/pworker.mjs gpu-job submit --kinds tools/simulation/starts162/jobs --kind starts162-policy
  --name "$N-$P-$S" --param "model=$M" --param "form=${FORM:-none}" --param "wires=${WIRES:-keys}" --param "links=${LINKS:-none}"
  --param "order=${ORDER:-links}" --param "out=$R/fits/$N" --param "passes=$P" --param "seconds=$S" --param "start=$START"
  --param "rate=$RATE" --param "seed=${SEED:-731}" --param "list=$L" --param "replaced=${REPLACED:-$R/replaced.txt}"
  --param "shown=${SHOWN:-none}" --param "layers=${LAYERS:-none}" --param "syntax=${SYNTAX:-none}" --param "names=${NAMES:-none}"
  --param "courtesy=${COURTESY:-none}" --param "chunker=${CHUNKER:-none}" --param "said=${SAID_FROM:-none}" --param "held=${HELD:-none}")
if [ "${DRY:-0}" = 1 ]; then printf '%s\n' "${cmd[*]}"; exit 0; fi
mkdir -p "$R/fits"
"${cmd[@]}" > "$R/submit-$N-$P-$S.txt" 2>&1 < /dev/null
grep -oE 'gpu-[0-9a-f]{12}' "$R/submit-$N-$P-$S.txt" | head -1
