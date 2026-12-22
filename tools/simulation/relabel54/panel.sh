#!/usr/bin/env bash
# Submit via pworker from the workspace root. One frozen panel per job.
set -eu
mode=$1
suite=$2
web=nlu-demo/benchmarks/webmeet
scripts=$web/scripts/context
id=$mode-mass38-relabel54-731
archive=wireVM-webmeet/runs/mass38/$id.zip
out=$web/results/context/stories35/controls/$id
test -s "$archive"
case "$suite" in
  transfer|cases) node wireVM-webmeet/tools/simulation/lookup41/evaluate.mjs "$mode" relabel54 "$suite" ;;
  replies) node "$scripts/mass38/replies41/run.mjs" "$archive" ;;
  diagram) node "$scripts/exchanges/panel.mjs" "$mode" "$archive" diagram "$out/diagram.jsonl" ;;
  knowledge)
    node "$scripts/exchanges/panel.mjs" "$mode" "$archive" knowledge "$out/knowledge.jsonl"
    node "$scripts/knowledge-recount.mjs" "$out/knowledge.json" "$out/knowledge.jsonl" ;;
  *) exit 2 ;;
esac
