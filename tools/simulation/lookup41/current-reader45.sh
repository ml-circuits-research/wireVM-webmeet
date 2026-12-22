#!/usr/bin/env bash
# Repeat the frozen evaluation of earlier candidates with the current reader.
# Run from the workspace root under pworker, in a new scratch directory.
set -eu
work=$1
mode=$2
w=wireVM-webmeet
q=tests/lineage/simulation/lookup41
t=tools/simulation
mkdir -p "$work/$w/$q" "$work/$w/$t/lookup41" "$work/$w/$t/exchanges" "$work/nlu-demo/docs/build"
ln -s "$PWD/sop-llm-dataset" "$work/sop-llm-dataset"
ln -s "$PWD/nlu-demo/docs/build/nlu" "$work/nlu-demo/docs/build/nlu"
for f in models wireVMTools runs tools/interview "$t/arms.mjs" "$t/backward31" "$t/load.mjs" "$t/author38" "$t/lookup41/utterances.mjs";do
  ln -s "$PWD/$w/$f" "$work/$w/$f"
done
cp "$w/$t/exchanges/reader.mjs" "$work/$w/$t/exchanges/"
cp "$w/$t/lookup41/evaluate.mjs" "$work/$w/$t/lookup41/"
cp "$w/$q/"{transfer,cases}.jsonl "$work/$w/$q/"
sha256sum "$work/nlu-demo/docs/build/nlu/soplang-nlu.mjs" "$work/$w/$t/lookup41/evaluate.mjs"
for stage in lookup authored;do
  for panel in transfer cases;do
    node --preserve-symlinks "$work/$w/$t/lookup41/evaluate.mjs" "$mode" "$stage" "$panel"
    for file in "$work/$w/$q/$mode-$stage-$panel".json*;do
      saved="$w/$q/reader44/$(basename "$file")"
      if [ -e "$saved" ];then cmp "$file" "$saved";else cp "$file" "$saved";fi
    done
  done
done
