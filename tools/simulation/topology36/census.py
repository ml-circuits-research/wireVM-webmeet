"""Enumerate graph classes. Count exposure using only the training split and immutable executor receipts."""
from collections import Counter,defaultdict
from functools import lru_cache
from itertools import permutations
from math import comb
from pathlib import Path
from hashlib import sha256
import gzip,json,sys
root=Path(__file__).resolve().parents[3]
out=root/'tests/lineage/simulation/topology36'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription/stories'
read=lambda p:json.loads(p.read_bytes())
digest=lambda b:sha256(b).hexdigest()
def save(path,body):
    if path.exists() or '--check' in sys.argv: assert path.read_text()==body,path
    else:
        with path.open('x') as f:f.write(body)
def training():
    gate=read(out.parent/'coverage/scene.json')
    body=gzip.decompress((data/'expanded.jsonl.gz').read_bytes())
    assert digest(body)==gate['accepted'] and gate['pass']
    allrows=list(map(json.loads,body.splitlines()))
    original=(data/'accepted.jsonl').read_bytes()
    assert body.startswith(original)
    indices=list(range(len(original.splitlines())))
    for r in map(json.loads,gzip.decompress((data/'admission.jsonl.gz').read_bytes()).splitlines()):
        if r['reason']!='accepted':continue
        assert r['original']==allrows[r['index']]['id'] and r['id']==allrows[len(indices)]['id']
        indices.append(r['index'])
    assert len(indices)==len(allrows)==gate['turns']
    assert all(r['split']=='train' for r in allrows)
    assert digest((json.dumps(indices,separators=(',',':'))+'\n').encode())==read(out.parent/'coverage/rehearsal.json')['allocation']
    return {'replay':[allrows[i] for i in indices],'backward':allrows}
@lru_cache(None)
def canonical(n,edges):
    # Directed edges, including reciprocal arrows. Vary node names and edge insertion order only.
    assert len(set(edges))==len(edges) and all(0<=a<n and 0<=b<n and a!=b for a,b in edges)
    labels=min(tuple(sorted((p[a],p[b]) for a,b in edges)) for p in permutations(range(n)))
    return str(n)+'/'+' '.join(str(a)+'>'+str(b) for a,b in labels)
def graph(scene):
    ids={o['id']:i for i,o in enumerate(o for o in scene['objects'] if o['kind']=='node')}
    links=tuple((ids[o['start']],ids[o['end']]) for o in scene['objects'] if o['kind']=='edge')
    return canonical(len(ids),links)
def describe(code):
    n,e=code.split('/')
    n=int(n)
    edges=[tuple(map(int,x.split('>'))) for x in e.split()]
    paths=set(edges)
    for k in range(n):
        paths|={(a,b) for a,u in paths for v,b in paths if u==v==k}
    seen={0}
    for _ in range(n):
        for a,b in edges:
            if a in seen or b in seen:seen.update((a,b))
    incoming=Counter(b for a,b in edges)
    outgoing=Counter(a for a,b in edges)
    tags=[]
    if len(seen)!=n:tags.append('disconnected')
    if any(i==j for i,j in paths):tags.append('cycle')
    if max(outgoing.values(),default=0)>1:tags.append('branch')
    if max(incoming.values(),default=0)>1:tags.append('merge')
    return dict(nodes=n,arrows=len(edges),connected=len(seen)==n,kind='+'.join(tags) if tags else ('chain' if n>1 else 'single'))
def main():
    raw=list(map(json.loads,(out/'graphs.jsonl').read_bytes().splitlines()))
    assert len(raw)==len({(t['n'],str(t['edges'])) for t in raw})==sum(comb(n*(n-1),k) for n in range(1,6) for k in range(10-n))
    table=defaultdict(Counter)
    for t in raw:
        key=canonical(t['n'],tuple(map(tuple,t['edges'])))
        table[key]['rejected' if t.get('rejected') else 'valid']+=1
    for arm,rows in training().items():
        for r in rows:
            if r['scene']['objects']:continue
            key=graph(r['after'])
            assert table[key]['valid']>0
            table[key][arm]+=1
    result=[dict(code=k,**describe(k),**{s:r[s] for s in ('valid','rejected','replay','backward')}) for k,r in sorted(table.items())]
    save(out/'classes.jsonl',''.join(json.dumps(r,separators=(',',':'))+'\n' for r in result))
    lines=['# Complete initial graph structures','',
        'Enumeration is independent of the development cases. Only node and arrow additions are required. Each column of coverage counts distinct directed graph types, ignoring order and names. Repetition cannot add types. See [all labelled trials](graphs.jsonl) and [every class and frequency](classes.jsonl).','',
        '| Nodes | Executed | Valid types | Rehearsal | Expanded | Connected types | Rehearsal | Expanded |',
        '|---|---:|---:|---:|---:|---:|---:|---:|']
    for n in [1,2,3,4,5,None]:
        rows=[t for t in result if (n is None or t['nodes']==n) and t['valid']]
        counts=[sum(t[k]>0 for t in rows if not connected or t['connected']) for connected in [False,True] for k in ('valid','replay','backward')]
        lines.append('| '+' | '.join(map(str,[n or 'All',sum(t['valid'] for t in rows)]+counts))+' |')
    lines+=['','The graph type is only one part of a request. A correct shape with wrong labels still fails. The connected subset ignores direction only for the connectivity check. Absent types need not be equally useful to visitors. No prevalence estimate follows from a uniform count.','']
    save(out/'census.md','\n'.join(lines))
    print('\n'.join(lines[6:12]))
if __name__=='__main__':main()
