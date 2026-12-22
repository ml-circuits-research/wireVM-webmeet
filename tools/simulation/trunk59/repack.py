"""Rebuild the original lookup rows in the very same order as the current fit.
Train-time feature parity only. Do not modify an archive or the parent schedule.
"""
import json
import os
from pathlib import Path
import sys

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parent/'fit31'))
from prepare import ROOT, digest, dump, prepare

read = lambda p: json.loads(p.read_bytes())
lines = lambda p: list(map(json.loads, p.open()))
base = ROOT/'runs'
ledger = ROOT/'tests/lineage/simulation/trunk59'
spec = read(ledger/'schedule.json')
work = base/'trunk59'/'repacked'
work.mkdir(exist_ok=True)
os.environ.update(WEBMEET_NOMINAL_SPANS='1', WEBMEET_ACK='1')
assert not os.environ.get('RELABEL54')
lane, lanes = map(int, sys.argv[1:])
assert 0 <= lane < lanes
groups = sorted((k for k in spec['sources'] if 'lookup41-' in k),
                key=lambda k: -spec['sources'][k]['rows'])
summary = {}
for key in groups[lane::lanes]:
    batch = spec['sources'][key]
    name = key[key.index('lookup41-'):]
    original = base/key/'input4.jsonl'
    assert digest(original) == batch['trace']
    previous = lines(original)
    assert len(previous) == batch['rows']
    data = base/name/'scene.jsonl'
    source = {row['id']:row for row in lines(data)}
    folder = work/name
    folder.mkdir(exist_ok=True)
    selected = folder/'scene.jsonl'
    if not selected.exists():
        with selected.open('x') as stream:
            for item in previous:
                r = source[item['id']]
                assert r['accepted'] and not r['history'] and r['split'] == 'train'
                stream.write(json.dumps(r, ensure_ascii=False, separators=(',',':'))+'\n')
    meta = folder/'input4.json'
    if not (folder/'overlap.json').exists():
        dump(folder/'overlap.json',dict(accepted=digest(selected), rows=batch['rows'],
             originalSelection=batch['trace'], excludeParents=[], nominalSpans=True))
    if not meta.exists():
        prepare('input4', selected, folder, joint=True)
    report = read(meta)
    current = folder/'input4.jsonl'
    assert report['trace'] == digest(current)
    assert report['encoder'] == digest(here.parent/'fit31/encode.mjs')
    assert report['accepted'] == digest(selected)
    assert report['rows'] == batch['rows']
    changed = 0
    for old, new in zip(previous, lines(current), strict=True):
        for field in ('id','parent','writer','input','before','after','labels','operation','context'):
            assert old[field] == new[field], (old['id'], field)
        changed += int(old['query'] != new['query'])
    summary[key] = dict(parent=batch['trace'], trace=report['trace'], rows=batch['rows'],
                        changedQueries=changed, packed=digest(folder/'input4.npz'))
    print(key, batch['rows'], changed, flush=True)
dest = work/('lane-'+str(lane)+'.json')
if dest.exists():
    assert read(dest) == summary
else:
    dump(dest,summary)
