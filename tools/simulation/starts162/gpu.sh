#!/bin/bash
# Beside the local model server: its own lock, a small memory cap, one job at a time.
cd "$(dirname "$0")/../../.."
export SOP_GPU_LOCK=/home/salboaie/work/sopworlds/.pworker-home/control/gpu-shared.lock SOP_GPU_MEM_FRACTION=0.25 OMP_NUM_THREADS=2
exec ../soplang-nlu/tools/gpu-run.sh ~/nlp-venv/bin/python -Bu tools/simulation/starts162/fit.py fit "$@"
