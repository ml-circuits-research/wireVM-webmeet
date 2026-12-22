"""Supplementary check of named edges when only creation order differs."""
import collections, gzip, hashlib, json
from pathlib import Path

out=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/lookup41/balanced45'
def names(calls):
    return [c['args']['name'] for c in calls if c['type']=='tool.draw-node']
def edges(calls):
    by_id={}
    pairs=[]
    for i,c in enumerate(calls):
        if c['type']=='tool.draw-node':
            by_id['obj'+str(i+1)]=c['args']['name']
        elif c['type']=='tool.draw-arrow':
            pairs.append(tuple(by_id[c['args'][k]] for k in ('from','to')))
        else:
            return None
    return sorted(pairs)

table={}
for mode in ('toolVSS','wireVSS'):
    p=out/('flow-'+mode+'.json')
    if not p.exists():continue
    data=gzip.decompress((out/('flow-'+mode+'.jsonl.gz')).read_bytes())
    assert json.loads(p.read_bytes())['raw']==hashlib.sha256(data).hexdigest()
    panel=table[mode]={}
    for arm in ('old','live'):
        counts=panel[arm]=collections.Counter()
        for r in map(json.loads,data.splitlines()):
            truth=r['reference']
            calls=r[arm]['calls']
            expected=names(truth)
            assert len(expected)==len(set(expected))
            actual=names(calls)
            counts['n']+=1
            counts['exactOrder']+=expected==actual
            counts['allNames']+=sorted(expected)==sorted(actual)
            counts['repeated']+=len(actual)!=len(set(actual))
            counts['outsideNameSet']+=bool(set(actual)-set(expected))
            counts['allNamesAndDirectedEdges']+=not r[arm].get('error') and sorted(expected)==sorted(actual) and edges(calls)==edges(truth)
print(table)
if len(table)==2:
    p=out/'graph.json'
    data=json.dumps(table,indent=2)+'\n'
    if p.exists():assert p.read_text()==data
    else:
        with p.open('x') as f:f.write(data)
