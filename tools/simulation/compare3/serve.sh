#!/bin/bash
# serve.sh NAME OUT [lanes]      measures a fit of the language model: OUT.gguf, OUT.txt and OUT.json of export.py
#
# Starts the server of llama.cpp for this one file, runs measure.sh against it and stops it. Each lane keeps its place
# in the server, where the declarations stay read between requests. The words are chosen by the greatest score.
set -u; cd "$(dirname "$0")/../../.."
N=$1; M=$2; L=${3:-4}; PORT=${PORT:-18271}; mkdir -p runs/compare/m
../local-llm/llama.cpp/build/bin/llama-server -m "$M.gguf" --host 127.0.0.1 --port "$PORT" -ngl 99 -t 2 -np "$L" -c $((L*8192)) --special --no-webui > "runs/compare/m/$N-server.log" 2>&1 < /dev/null &
server=$!; trap 'kill $server 2>/dev/null' EXIT
for i in $(seq 60); do curl -sf "http://127.0.0.1:$PORT/health" > /dev/null && break; kill -0 $server 2>/dev/null || { tail -5 "runs/compare/m/$N-server.log"; exit 1; }; sleep 1; done
case ${SETS:-measure} in
  measure) bash tools/simulation/compare3/measure.sh "$N" "$M.json" "$L";;
  kept) for s in kept probes; do bash tools/simulation/compare3/$s.sh "$M.json" "runs/compare/kept/$N" "$L"; done;;   # the sets not in measure.sh
esac
