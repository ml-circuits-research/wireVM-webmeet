"""Versioned development results from the unchanged 300-case grader. Run via pworker."""
from pathlib import Path
from hashlib import sha256
import json,os,shutil,sys,subprocess,tempfile
root=Path(__file__).resolve().parents[4]
version,stage,suite,flags=sys.argv[1:]
assert all(t.replace('-','').isalnum() for t in sys.argv[1:])
n=Path('nlu-demo/benchmarks/webmeet')
s=Path('scripts/context/parameters79')
r=Path('results/context/parameters79')
origin=root/n
area=Path(tempfile.mkdtemp(dir='/dev/shm',prefix='parameters-'))
web=area/n
destination=origin/r/'revisions'/version
path=destination/stage/flags
path.mkdir(exist_ok=True,parents=True)
assert not (path/(suite+'.json')).exists()
w=Path('wireVM-webmeet')
for item in (w/'tools',w/'wireVMTools'):
    shutil.copytree(root/item,area/item,ignore=shutil.ignore_patterns('__pycache__','control'))
for item in (w/'models',w/'tests',w/'runs',Path('soplang-nlu'),Path('sop-llm-dataset')):
    (area/item).symlink_to(root/item)
shutil.copytree(origin/s,web/s)
(web/'cases').symlink_to(origin/'cases')
(area/'nlu-demo/docs').symlink_to(root/'nlu-demo/docs')
(web/r).parent.mkdir(exist_ok=True,parents=True)
direct=flags=='off'
if direct:
    (web/r).symlink_to(destination)
else:
    reference=origin/r/stage/'off'
    assert (reference/(suite+'.json')).exists()
    # Link the existing control inside this job's scratch directory only.
    (web/r/stage).mkdir(parents=True)
    (web/r/stage/'off').symlink_to(reference)
    (web/r/stage/flags).symlink_to(path)
code=area/'wireVM-webmeet/wireVMTools'
def hashes():
    return {str(p.relative_to(code)):sha256(p.read_bytes()).hexdigest() for p in sorted(code.rglob('*.mjs'))}
before=hashes()
subprocess.run(['node','--preserve-symlinks',web/s/'measure.mjs',stage,suite,flags],check=True)
assert before==hashes()
subprocess.run([sys.executable,'-B',web/s/'compare.py',stage,flags,suite],check=True)
report=json.loads((path/(suite+'.json')).read_bytes())
with (path/(suite+'-implementation.json')).open('x') as f:
    json.dump(dict(version=version,results=report['raw'],files=before),f,indent=2)
    f.write('\n')
