"""Filter entire train families for public text overlap, then replay complete transactions."""
from pathlib import Path
import json,sys
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'fit31'))
from prepare import prepare,digest,dump,ROOT
web=ROOT.parent/'nlu-demo/benchmarks/webmeet'
sys.path.insert(0,str(web/'scripts/context/fit31'))
import overlap
def run(source):
    held={overlap.key(u) for p in overlap.checks for u in overlap.utterances(p)}
    extra=[web/'cases/context'/k/'exclude.json' for k in ('invariance35','stories35')]
    for p in extra:held.update(json.loads(p.read_bytes()))
    folder=ROOT/'runs/mass38'/source
    folder.mkdir(exist_ok=True,parents=True)
    data=ROOT/'runs'/source/'scene.jsonl'
    rows=[json.loads(s) for s in data.open()]
    reserved=set(json.loads((ROOT/'tests/lineage/simulation/find39/split.json').read_bytes())['development'])
    assert all(r['parent'] not in reserved for r in rows)
    parents=sorted({r['parent'] for r in rows if any(overlap.key(t['say']) in held for t in [*r['history'],r])})
    lock=dict(accepted=digest(data),rows=len(rows),excludeParents=parents,
              development={str(p.relative_to(web)):digest(p) for p in [*extra,*overlap.checks]})
    print(source,len(rows),len(parents),flush=True)
    dest=folder/'overlap.json'
    if dest.exists():assert json.loads(dest.read_bytes())==lock
    else:dump(dest,lock)
    prepare('input4',data,folder,joint=True)
if __name__=='__main__':run(sys.argv[1])
