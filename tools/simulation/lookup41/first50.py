"""First mismatch on training plans, separate from final graph equality."""
import collections, gzip, hashlib, json
from pathlib import Path

out=Path(__file__).resolve().parents[3]/'tests/lineage/simulation/lookup41/balanced45'
def first(expected,trial):
    calls=trial['calls']
    for i,want in enumerate(expected):
        if i>=len(calls):
            return 'prefix with error' if trial.get('error') else 'short prefix'
        got=calls[i]
        if got['type']!=want['type']:
            return 'different operation'
        if got['args']!=want['args']:
            return 'wrong '+want['type']+' arguments'
    if len(calls)>len(expected):
        return 'extra operation'
    return 'failed after all calls' if trial.get('error') else 'exact plan'

tables={}
for mode in ('toolVSS','wireVSS'):
    p=out/('flow-'+mode+'.json')
    if not p.exists():continue
    report=json.loads(p.read_bytes())
    data=gzip.decompress((out/('flow-'+mode+'.jsonl.gz')).read_bytes())
    assert report['raw']==hashlib.sha256(data).hexdigest()
    rows=list(map(json.loads,data.splitlines()))
    assert len(rows)==len({r['parent'] for r in rows})==report['n']
    table=tables[mode]={}
    for state in ('old','live'):
        counts=collections.Counter(first(r['reference'],r[state]) for r in rows)
        assert counts['exact plan']==report['exact'][state]
        same=[r for r in rows if [c['type'] for c in r[state]['calls']]==[c['type'] for c in r['reference']]]
        assert len(same)==report['sequence'][state]
        def same_args(r,op):
            return all(a['args']==b['args'] for a,b in zip(r['reference'],r[state]['calls']) if a['type']==op)
        table[state]=dict(firstMismatch=counts,sameSequence=len(same),
            allNodeNames=sum(same_args(r,'tool.draw-node') for r in same),
            allArrowArguments=sum(same_args(r,'tool.draw-arrow') for r in same))
print(json.dumps(tables))
if len(tables)==2:
    p=out/'first.json'
    data=json.dumps(tables,indent=2)+'\n'
    if p.exists():assert p.read_text()==data
    else:
        with p.open('x') as f:f.write(data)
