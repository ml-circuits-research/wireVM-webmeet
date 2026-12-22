#!/usr/bin/env bash
# Run the diagnostic under pworker, with the browser build pinned in panel.sh.
set -eu
work=$(mktemp -d /dev/shm/nominals-XXXXXXXX)
mkdir "$work/nlu-demo"
for repo in wireVM-webmeet sop-llm-dataset nlu-demo/benchmarks; do
  ln -s "$PWD/$repo" "$work/$repo"
done
git -C nlu-demo archive bdda0842b0a8befbe4e4532df9840afec59132e6 docs/build/manifest.mjs docs/build/nlu/soplang-nlu.mjs docs/build/nlu/rvss.zip docs/build/nlu/soplang-nlu-assets.zip | tar -x -C "$work/nlu-demo"
cd "$work"
node --preserve-symlinks --preserve-symlinks-main wireVM-webmeet/tools/simulation/trunk59/nominals.mjs "$1"
