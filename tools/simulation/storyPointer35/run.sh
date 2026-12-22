#!/bin/bash
# Run inside the wireVM-webmeet worktree, through pworker.
set -eu
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
python=${PYTHON:-python3}
scripts=tools/simulation/storyPointer35
if test "$1" = prepare; then
  export POINTER35_PHASE="$2"
  mkdir -p runs/storyPointer35/original
  node "$scripts"/classes.mjs
  "$python" -B "$scripts"/pool.py
elif test "$1" = coverage; then
  export POINTER35_PHASE="$2"
  "$python" -B "$scripts"/exposure.py
else
  export POINTER35_PHASE=scene
  "$python" -Bu "$scripts"/train_stories.py "$1"
  "$python" -B "$scripts"/restore.py "$1" --check
  node "$scripts"/verify.mjs "$1"
fi
