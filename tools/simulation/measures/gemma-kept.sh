#!/bin/bash
# gemma-kept.sh NAME OUT LANES: the server of llama.cpp for one file, kept.sh against it, the server stopped.
cd /home/salboaie/work/sopworlds/wireVM-compare; N=$1; M=$2; L=$3; PORT=18271
../local-llm/llama.cpp/build/bin/llama-server -m "$M.gguf" --host 127.0.0.1 --port "$PORT" -ngl 99 -t 2 -np "$L" -c $((L*8192)) --special --no-webui > "runs/compare/m/$N-server2.log" 2>&1 < /dev/null &
server=$!; trap 'kill $server 2>/dev/null' EXIT
for i in $(seq 60); do curl -sf "http://127.0.0.1:$PORT/health" > /dev/null && break; kill -0 $server 2>/dev/null || { tail -5 "runs/compare/m/$N-server2.log"; exit 1; }; sleep 1; done
bash runs/compare/kept.sh "$N" "$M.json" "$L"
