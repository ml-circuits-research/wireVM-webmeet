"""Replay prior supervision without changing any target, world, split or weight."""
from collections import Counter
from pathlib import Path
import sys, json, gzip, os, hashlib

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent/'fit31'))
from prepare import ROOT, digest, dump, prepare

read = lambda p: json.loads(p.read_bytes())
base = ROOT/'runs'
audit = ROOT/'tests/lineage/simulation'
spec = read(audit/'compose71'/'schedule.json')
os.environ.update(WEBMEET_NOMINAL_SPANS='1', WEBMEET_ACK='1', WEBMEET_ORDERED='1')
assert not os.environ.get('RELABEL54')

def rebuild(header):
    info = read(header)
    key = info['key']
    batch = spec['sources'][key]
    previous = base/key/'input4.jsonl'
    assert info['trace'] == digest(previous) == batch['trace']
    source = base/key.removeprefix('mass38/')/'scene.jsonl'
    assert digest(source) == info['source']
    old = list(map(json.loads,previous.open()))
    assert info['rows'] == batch['rows'] == len(old)
    raw = gzip.decompress(header.with_suffix('.jsonl.gz').read_bytes())
    assert hashlib.sha256(raw).hexdigest() == info['raw']
    slug = 'order74-refresh-'+Path(key).name
    folder = base/'mass38'/slug
    folder.mkdir(exist_ok=True,parents=True)
    scene = base/slug/'scene.jsonl'
    scene.parent.mkdir(exist_ok=True)
    preserved = {}
    def rows():
        for i,(r,entry,prior) in enumerate(zip(map(json.loads,source.open()),map(json.loads,raw.splitlines()),old,strict=True)):
            assert entry['index']==i and r['id']==entry['id']==prior['id']
            assert r['accepted'] and r['split']=='train' and r['history']==[]
            if entry['accepted']:
                r.update(syntax=entry['syntax'],sourceOrder=entry['sourceOrder'],expectedStart=entry['start'])
            else:
                preserved[r['id']]=entry['error']
                r.update(legacyReceipt=info['raw'])
            yield (json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    if not scene.exists():
        with scene.open('xb') as f:f.writelines(rows())
    else:
        assert all(a==b for a,b in zip(scene.open('rb'),rows(),strict=True))
    assert len(preserved)==info['rows']-info['accepted']
    overlap = dict(accepted=digest(scene),rows=len(old),originalSelection=batch['trace'],excludeParents=[],
                   sourceOrder=True,refresh=info['raw'],reader=info['reader'],inherited=key,legacy=preserved)
    if not (folder/'overlap.json').exists():dump(folder/'overlap.json',overlap)
    else:assert read(folder/'overlap.json')==overlap
    path=folder/'input4.json'
    if not path.exists():prepare('input4',scene,folder,joint=True)
    current=read(path)
    assert current['trace']==digest(folder/'input4.jsonl')
    assert current['encoder']==digest(here.parent/'fit31/encode.mjs')
    assert current['accepted']==digest(scene) and current['rows']==info['rows']
    changed=Counter()
    for a,b in zip(old,map(json.loads,(folder/'input4.jsonl').open()),strict=True):
        for field in ('id','parent','writer','before','after','labels','operation','prefix','context'):
            assert a[field]==b[field],(a['id'],field)
        for field in ('query','step','input'):
            changed[field]+=a[field]!=b[field]
        if b['id'] in preserved:assert a['query']==b['query']
    result=dict(original=key,trace=current['trace'],refresh=info['raw'],old=batch['trace'],
                rows=info['rows'],legacy=preserved,changed=changed,packed=digest(folder/'input4.npz'))
    if not (folder/'refresh.json').exists():dump(folder/'refresh.json',result)
    else:assert read(folder/'refresh.json')==result
    print(slug,info['rows'],'unchanged targets, legacy inputs',len(preserved),dict(changed),flush=True)

if __name__=='__main__':
    directory=Path(sys.argv[1])
    for item in sys.argv[2:]:rebuild(directory/(item+'.json'))
