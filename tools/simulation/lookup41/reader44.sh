#!/usr/bin/env bash
# Read only the new portable module and the existing release weights.
# Preserve the complete original benchmark, including its hard-coded digests.
set -eu
root=$(pwd)
stage=$1
mode=$2
run=$3
w=wireVM-webmeet
q=tests/lineage/simulation/lookup41
t=tools/simulation
mkdir -p "$run/$w/$q" "$run/$w/$t/lookup41" "$run/$w/$t/exchanges" "$run/nlu-demo/docs/build"
ln -s "$root/sop-llm-dataset" "$run/sop-llm-dataset"
ln -s "$root/soplang-nlu/portableLib/dist" "$run/nlu-demo/docs/build/nlu"
for f in models wireVMTools runs tools/interview "$t/arms.mjs" "$t/backward31" "$t/load.mjs" "$t/author38" "$t/lookup41/utterances.mjs"; do
  ln -s "$root/$w/$f" "$run/$w/$f"
done
cp "$w/$t/exchanges/reader.mjs" "$run/$w/$t/exchanges/"
cp "$w/$t/lookup41/"{evaluate,replay,replay-plan}.mjs "$run/$w/$t/lookup41/"
cp "$w/$q/cases.jsonl" "$run/$w/$q/"
sha256sum "$run/nlu-demo/docs/build/nlu/soplang-nlu.mjs" "$run/$w/$t/lookup41/evaluate.mjs"
if [ "$stage" = free45 ]; then
  for source in plans controls neighbours relative compound; do
    node --preserve-symlinks "$run/$w/$t/lookup41/replay.mjs" "$source" free45 "$run/raw" 0 1
  done
else
  node --preserve-symlinks "$run/$w/$t/lookup41/evaluate.mjs" "$mode" "$stage" cases
  dest="$w/$q/reader44"
  mkdir -p "$dest"
  for file in "$run/$w/$q/"*-cases.json*;do
    if [ -e "$dest/$(basename "$file")" ];then cmp "$file" "$dest/$(basename "$file")";else cp "$file" "$dest/";fi
  done
fi
