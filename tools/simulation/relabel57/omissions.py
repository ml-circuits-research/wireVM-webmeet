"""Rejoin every discarded row, including all sources outside the review sample."""
from sources import root, out, folder, compact, sha, source
from collections import defaultdict
import hashlib
import gzip
import json

base = out.parent / 'relabel54'
schedule = json.loads((base/'schedule.json').read_bytes())
source_text = defaultdict(set)
for line in (root / 'runs/lexical-v1/rehearsal.jsonl').open():
    for r in json.loads(line):
        source_text[r['syntax']].add(r['text'])
for line in (root / 'runs/interleaved-sources/cases.jsonl').open():
    for r in json.loads(line)['commands']:
        source_text[r['syntax']].add(r['text'])
items = []
for key, info in schedule['ledger'].items():
    if not info.get('omitted'):
        continue
    variant, tag = info['selected'].split('/')
    raw = gzip.decompress((base / ('bound' if variant=='bound54' else 'nominal') / (tag+'.jsonl.gz')).read_bytes())
    assert hashlib.sha256(raw).hexdigest()==info['audit']
    omitted = {d['i']:d for d in map(json.loads,raw.splitlines()) if d.get('reason')}
    assert len(omitted)==sum(info['omitted'].values())
    if key=='exchanges-v1':
        for i,line in enumerate((folder/'exchanges-v1.jsonl').open()):
            if i not in omitted:
                continue
            r=json.loads(line)['source57']
            (text,)=source_text[r['syntax']]
            assert sha(r['calls'])==omitted[i]['originalLabels']
            items.append(dict(key=key,i=i,id='exchange-'+str(i),say=text,**r))
        continue
    path=root/'runs'/key/'input4.jsonl'
    assert hashlib.sha256(path.read_bytes()).hexdigest()==info['original']
    ids={r['id']:i for i,r in enumerate(map(json.loads,path.open())) if i in omitted}
    assert len(ids)==len(omitted)
    for row in source(key):
        if row['id'] not in ids:
            continue
        i=ids[row['id']]
        assert sha(row['calls'])==omitted[i]['originalLabels']
        items.append(dict(key=key,i=i,**row))
assert len(items)==schedule['counts']['omitted']
print('Previously omitted',len(items))
with (folder/'omitted.jsonl').open('x') as f:
    for r in items:
        f.write(compact(r)+'\n')
