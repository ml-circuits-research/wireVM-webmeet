"""Verify the original, already search-labelled scene packs against actual executor receipts."""
from collections import Counter
from scan import base,read,out,sha,json
report={}
for key,meta in read(out/'before.json').items():
    if not key.startswith('mass38/lookup41-'):continue
    path=base/key.split('/')[1]/'scene.jsonl'
    assert sha(path.read_bytes())==read(base/key/'input4.json')['accepted']
    counts=Counter()
    for row,trace in zip(map(json.loads,path.open()),map(json.loads,(base/key/'input4.jsonl').open()),strict=True):
        assert row['id']==trace['id'] and row['split']=='train'
        counts['rows']+=1
        old={o['id'] for o in row['scene']['objects']}
        found=Counter()
        hits=iter(row.get('hits',[]))
        for c in row['calls']:
            if c['type']=='tool.draw-find':
                hit=next(hits)
                counts['searches']+=1
                if hit['status']=='found':
                    assert len(hit['objects'])==1
                    found.update(hit['objects'])
            for v in c['args'].values():
                if v in old:
                    counts['arguments']+=1
                    if found[v]:found[v]-=1
                    else:counts['unbound']+=1
        assert next(hits,None) is None
    assert counts['rows']==meta['rows']
    assert counts['arguments']==sum(meta['counts'].get(t,0) for t in ('draw.node','draw.edge','draw.group'))
    assert not counts['unbound'],(key,counts)
    report[key]=counts
(out/'receipts.json').write_text(json.dumps(report,indent=2)+'\n')
print(sum(report.values(),Counter()))
