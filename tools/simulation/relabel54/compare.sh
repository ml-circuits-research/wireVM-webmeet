#!/usr/bin/env bash
# Run an unchanged archived panel. Cross the two tool revisions and the two weight files.
set -euo pipefail
mode=$1
stage=$2
book=$3
case "$mode" in toolVSS|wireVSS) ;; *) exit 2 ;; esac
case "$stage" in lookup|relabel54) ;; *) exit 2 ;; esac
case "$book" in strict) revision=d5cc165 ;; tolerant) revision=e14cdb7 ;; *) exit 2 ;; esac
work=$(mktemp -d /dev/shm/drawing54-XXXXXXXX)
web=nlu-demo/benchmarks/webmeet
w=wireVM-webmeet
mkdir -p "$work/$w" "$work/$web"
for link in "$w/models" "$w/tools" "$w/runs" sop-llm-dataset "$web/cases" "$web/results";do
  ln -s "$PWD/$link" "$work/$link"
done
git -C "$w" archive "$revision" wireVMTools | tar -x -C "$work/$w"
git -C "$w" rev-parse "$revision"
cp -R "$web/scripts" "$work/$web/"
git -C nlu-demo archive bdda0842b0a8befbe4e4532df9840afec59132e6 docs/build/manifest.mjs docs/build/nlu/soplang-nlu.mjs docs/build/nlu/rvss.zip docs/build/nlu/soplang-nlu-assets.zip | tar -x -C "$work/nlu-demo"
cd "$work"
echo 'fc79a9eda629c34bbd497400a213bc8040f6e8be6b82ff4a6b9e87a91fe06399  nlu-demo/docs/build/nlu/soplang-nlu.mjs' | sha256sum -c -
id=$mode-mass38-$stage-731
out=$web/results/context/mass38/strict54/$mode-$stage-$book.jsonl
node --preserve-symlinks "$web/scripts/context/exchanges/panel.mjs" "$mode" "$w/runs/mass38/$id.zip" diagram "$out"
