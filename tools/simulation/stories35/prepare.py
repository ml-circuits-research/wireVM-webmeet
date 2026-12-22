"""Replay full committed exchanges with the same encoder as the browser."""
import sys,importlib.util
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[2]
source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/stories/accepted.jsonl'
arm=sys.argv[1]
assert arm in ('original','scene')
if arm=='scene':source=root/'runs/stories35/scene.jsonl'
out=root/'runs/stories35'/arm
out.mkdir(parents=True)
sys.path.insert(0,str(here.parent/'fit31'))
from prepare import prepare
spec=importlib.util.spec_from_file_location('screen',root.parent/'nlu-demo/benchmarks/webmeet/scripts/context/fit31/overlap.py')
screen=importlib.util.module_from_spec(spec)
spec.loader.exec_module(screen)
screen.train=source
sys.argv=[sys.argv[0],str(out/'overlap.json')]
screen.main()
prepare('input4',source,out)
