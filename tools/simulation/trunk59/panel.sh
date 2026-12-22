#!/usr/bin/env bash
# Submit via pworker from the workspace root. One frozen panel per job.
set -eu
mode=$1
suite=$2
stage=${3:-trunk59}
[[ "$stage" =~ ^[a-z]+[0-9]+$ ]] || exit 2
web=nlu-demo/benchmarks/webmeet
scripts=$web/scripts/context
id=$mode-mass38-$stage-731
archive=wireVM-webmeet/runs/mass38/$id.zip
out=$web/results/context/stories35/controls/$id
test -s "$archive"
# The archived short and factual fixtures enforce a reader source hash.
# Keep that release in a distinct tree as in frozen45.sh. Do not edit the fixtures.
if [ "$suite" = diagram ] || [ "$suite" = knowledge ]; then
  root=$PWD
  work=$(mktemp -d /dev/shm/$stage-XXXXXXXX)
  mkdir -p "$work/$web"
  for link in wireVM-webmeet sop-llm-dataset "$web/cases" "$web/results"; do
    ln -s "$root/$link" "$work/$link"
  done
  cp -R "$web/scripts" "$work/$web/"
  git -C nlu-demo archive bdda0842b0a8befbe4e4532df9840afec59132e6 docs/build/manifest.mjs docs/build/nlu/soplang-nlu.mjs docs/build/nlu/rvss.zip docs/build/nlu/soplang-nlu-assets.zip | tar -x -C "$work/nlu-demo"
  cd "$work"
  echo 'fc79a9eda629c34bbd497400a213bc8040f6e8be6b82ff4a6b9e87a91fe06399  nlu-demo/docs/build/nlu/soplang-nlu.mjs' | sha256sum -c -
  export NODE_OPTIONS=--preserve-symlinks
fi
case "$suite" in
  transfer|cases) node wireVM-webmeet/tools/simulation/lookup41/evaluate.mjs "$mode" "$stage" "$suite" ;;
  replies) node "$scripts/mass38/replies41/run.mjs" "$archive" ;;
  diagram) node "$scripts/exchanges/panel.mjs" "$mode" "$archive" diagram "$out/diagram.jsonl" ;;
  knowledge)
    node "$scripts/exchanges/panel.mjs" "$mode" "$archive" knowledge "$out/knowledge.jsonl"
    node "$scripts/knowledge-recount.mjs" "$out/knowledge.json" "$out/knowledge.jsonl" ;;
  *) exit 2 ;;
esac
