#!/bin/bash
# From the workspace root, inside a registered pworker job.
set -eu
mode=$1
condition=$2
seed=$3
work=wireVM-webmeet/runs/web31
scripts=nlu-demo/benchmarks/webmeet/scripts/context
report=nlu-demo/benchmarks/webmeet/results/context/web31
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
python=${PYTHON:-python3}
"$python" -Bu wireVM-webmeet/tools/simulation/web31/continue.py "$mode" "$condition" "$seed"
for arm in replay backward;do
  name=$mode-web31-$condition-$arm-$seed
  node "$scripts/exchanges/panel.mjs" "$mode" "$work/$name.zip" check "$report/$name/check.jsonl"
  "$python" - "$work/$name" "$report/$name/check.jsonl" <<'PY'
from pathlib import Path
import sys, json
stem=Path(sys.argv[1])
meta=json.loads(stem.with_suffix('.json').read_text())
check=json.loads(Path(sys.argv[2]).read_text())
assert not check['equal'] and len(check['rows'])==4 and check['weights']==meta['sha256']
with stem.with_suffix('.ready.json').open('x') as f:
    json.dump(dict(name=stem.name,sha256=check['weights'],mode=meta['mode'],condition=check['condition'],arm=meta['params']['corpus'],seed=meta['params']['seed']),f)
    f.write('\n')
PY
done
