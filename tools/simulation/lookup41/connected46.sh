#!/usr/bin/env bash
# Compare connected-nominals-v2 with the original isolated lookup run.
# CPU pworker job from the workspace root. No changes to the frozen evaluator.
set -eu
run=$1
mode=$2
stage=$3
w=wireVM-webmeet
q=tests/lineage/simulation/lookup41
t=tools/simulation
mkdir -p "$run/$w/$q" "$run/$w/$t/lookup41"
ln -s "$PWD/sop-llm-dataset" "$run/sop-llm-dataset"
for f in models wireVMTools runs "$t/exchanges";do
  ln -s "$PWD/$w/$f" "$run/$w/$f"
done
ln -s "$PWD/$w/$t/load.mjs" "$run/$w/$t/original.mjs"
cat > "$run/$w/$t/load.mjs" <<'JS'
import {loadCandidate as open} from './original.mjs'
export async function loadCandidate(...args){
  const result=await open(...args)
  result.runtime.host.valueProjection='connected-nominals-v2'
  return result
}
JS
cp "$w/$t/lookup41/evaluate.mjs" "$run/$w/$t/lookup41/"
cp "$w/$q/"{transfer,cases}.jsonl "$run/$w/$q/"
sha256sum nlu-demo/docs/build/nlu/soplang-nlu.mjs "$run/$w/$t/lookup41/evaluate.mjs" "$w/wireVMTools/common/wires.mjs"
for panel in cases transfer;do
  node "$run/$w/$t/lookup41/evaluate.mjs" "$mode" "$stage" "$panel"
  mkdir -p "$w/$q/connected46"
  for file in "$run/$w/$q/$mode-$stage-$panel".json*;do
    saved="$w/$q/connected46/$(basename "$file")"
    if [ -e "$saved" ];then cmp "$file" "$saved";else cp "$file" "$saved";fi
  done
done
