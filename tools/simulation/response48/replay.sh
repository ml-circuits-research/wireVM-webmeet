#!/usr/bin/env bash
# One CPU lane under pworker. Keep partial outputs for failed calls.
set -eu
cd wireVM-webmeet
work=$1
kind=$2
lib=tools/simulation/conversationPlans38
node "$lib/replay.mjs" "$kind" "$work/$kind.jsonl" "$work/$kind"
"$HOME/nlp-venv/bin/python" -Bu "$lib/pack.py" "$work/$kind" "$work/packed/$kind"
