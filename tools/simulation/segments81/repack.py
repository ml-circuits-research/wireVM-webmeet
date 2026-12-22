"""Expand the input to SOP attachments and replay the corresponding pointer labels."""
from pathlib import Path
from collections import Counter
import json,os,sys
from hashlib import sha256
from time import monotonic
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'fit31'))
from prepare import prepare,ROOT,digest,dump
load=lambda p:json.loads(p.read_bytes())
schedule=ROOT/'tests/lineage/simulation/order74/schedule.json'
parent=load(schedule)
runs=ROOT/'runs'
os.environ.update(WEBMEET_NOMINAL_SPANS='1', WEBMEET_ACK='1', WEBMEET_ORDERED='1', WEBMEET_SEGMENTS='1')
assert not os.environ.get('RELABEL54')
def sources():
    return {k:v for k,v in parent['sources'].items() if k.startswith('mass38/order74-')}
def destination(k):
    assert k.startswith('mass38/order74-')
    return k.replace('order74-','segments81-')
def save(path,report):
    if not path.exists():dump(path,report)
    else:assert load(path)==report,path
def build(k):
    start=monotonic()
    info=parent['sources'][k]
    scene=runs/Path(k).name/'scene.jsonl'
    folder=runs/destination(k)
    path=folder/'input4.json'
    before=runs/k/'input4.jsonl'
    assert digest(scene)==info['accepted'] and digest(before)==info['trace']
    folder.mkdir(parents=True,exist_ok=True)
    lock=load(runs/k/'overlap.json')
    assert lock['accepted']==info['accepted'] and lock['rows']==info['rows'] and not lock['excludeParents']
    save(folder/'overlap.json',lock)
    if not path.exists():prepare('input4',scene,folder,joint=True)
    after=folder/'input4.jsonl'
    meta=load(path)
    assert digest(after)==meta['trace'] and meta['rows']==info['rows']
    assert meta['encoder']==digest(here.parent/'fit31/encode.mjs')
    counts,changes,failures=Counter(),Counter(),Counter()
    rows=0
    for old,current in zip(map(json.loads,before.open()),map(json.loads,after.open()),strict=True):
        rows+=1
        for key in ('id','parent','writer','before','after','input','operation','prefix','context'):
            assert old[key]==current[key],(old['id'],key)
        proof=current.get('relabel')
        if not proof:
            assert old['labels']==current['labels']
            counts['legacy']+=1
            continue
        assert old['labels']==proof['originalLabels']
        assert current['labels']==proof['labels']
        counts['inputChanged']+=int(old['query']!=current['query'])
        counts['labelChanged']+=int(old['labels']!=current['labels'])
        counts['additionalSegments']+=proof['offered']
        counts['proposed']+=proof['proposed']
        counts['selected']+=len(proof['changes'])
        counts['wider']+=sum(t['width']>t['original'] for t in proof['changes'])
        for c in proof['changes']:changes[c['type']+'/'+c['kind']]+=1
        failures.update(t['failure'] for t in proof['attempts'])
    assert rows==info['rows']
    report=dict(source=k,parent=digest(schedule),rows=rows,old=info['trace'],trace=meta['trace'],
                packed=digest(folder/'input4.npz'),counts=counts,changes=changes,attempts=failures,
                implementation={str(p.relative_to(ROOT)):digest(p) for p in [
                   here/'relabel.mjs',here/'repack.py',here.parent/'fit31/encode.mjs',
                   ROOT/'wireVMTools/common/source-segments.mjs',ROOT/'wireVMTools/common/wires.mjs',
                   ROOT/'wireVMTools/common/vm.mjs',ROOT/'wireVMTools/diagram/draw.mjs',
                   *sorted((ROOT/'wireVMTools/diagram/parameters').glob('*.mjs'))]})
    save(folder/'segments.json',report)
    print(k,rows,dict(counts),round(monotonic()-start,1),flush=True)
if __name__=='__main__':
    if sys.argv[1]=='groups':
        first,stride=map(int,sys.argv[2:])
        assert 0<=first<stride
        keys=sorted(sources(),key=lambda k:-parent['sources'][k]['rows'])
        for key in keys[first::stride]:
            if not (runs/destination(key)/'segments.json').exists():build(key)
    else:
        for name in sys.argv[1:]:build('mass38/order74-'+name)
