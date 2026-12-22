"""Pack the very same scenes in two verified label orders."""
from pathlib import Path
import sys,importlib.util
here=Path(__file__).resolve().parent
root=here.parents[2]
study='balanced34' if '--balanced' in sys.argv else 'order33' if '--paired' in sys.argv else 'order32'
work=root/'runs'/study
files=root.parent/'nlu-demo/benchmarks/webmeet/scripts/context/fit31'
spec=importlib.util.spec_from_file_location('screen',files/'overlap.py')
screen=importlib.util.module_from_spec(spec)
spec.loader.exec_module(screen)
sys.path.insert(0,str(here.parent/'fit31'))
from prepare import prepare
which=sys.argv[1]
assert which in ('scene','request')
folder=work/which
folder.mkdir()
screen.train=work/(which+'.jsonl')
sys.argv[1]=str(folder/'overlap.json')
screen.main()
prepare('input1',screen.train,folder)
