"""Measure repeated plans, words, formal readings and effects without inferring causality."""
from pathlib import Path
from hashlib import sha256
from collections import Counter, defaultdict
import itertools
import json
import gzip
import re
import sys

root=Path(__file__).resolve().parents[3]
base=root/'tests/lineage/simulation'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
slug=sys.argv[1]
names=sys.argv[2:] or ['opus','sonnet','haiku','sol','terra','luna']
sha=lambda b:sha256(b).hexdigest()
def rows(path):
    meta=json.loads(path.with_suffix('.json').read_bytes())
    body=gzip.decompress(path.with_suffix('.jsonl.gz').read_bytes())
    assert sha(body)==meta['raw']
    return meta,list(map(json.loads,body.splitlines()))

def shape(s):
    # Preserve wire types, role names, atom classes, links and word counts.
    return re.sub(r'"(?:\\.|[^"\\])*"','"_"',s)

def summary(by,keys):
    result={}
    for key in keys:
        counts=Counter()
        for group in by.values():counts[len({r[key] for r in group.values()})]+=1
        result[key]=dict(distinct=sum(n*m for n,m in counts.items()),perBoard=dict(sorted(counts.items())))
    return result

groups=defaultdict(dict)
per_writer={}
keys=['text','syntax','structure','calls']
if slug in ('composition60','mixed72'):
    src=data/slug
    if slug=='mixed72':src=src/'train'
    for writer in names:
        proof,messages=rows(src/writer)
        n=0
        for r in messages:
            if not r['accepted'] or (slug=='mixed72' and r['method']!='infer'):continue
            row=groups[r['parent']]
            assert writer not in row
            row[writer]=dict(text=' '.join(r['say'].casefold().split()),syntax=r['syntax'],
               structure=shape(r['syntax']),calls=json.dumps(r['calls'],sort_keys=True))
            n+=1
        per_writer[writer]=dict(raw=proof['raw'],accepted=n)
    result=dict(sources=per_writer,rows=sum(map(len,groups.values())),boards=len(groups),
       writersPerBoard=dict(sorted(Counter(map(len,groups.values())).items())),comparison=summary(groups,keys))
else:
    for writer in names:
        p=base/'composition60'/slug/('wireVSS-'+writer+'-atomic')
        proof,messages=rows(p)
        per_writer[writer]={k:proof[k] for k in ['raw','model','pass','effects','goals','n']}
        for r in messages:
            row=groups[r['parent']]
            assert writer not in row
            row[writer]=dict(passBoard=r['pass'],effects=sum(r['steps']),final=r.get('after'),valid=r.get('read',False))
    assert all(len(g)==len(names) for g in groups.values())
    result=dict(sources=per_writer,rows=sum(map(len,groups.values())),boards=len(groups),
        comparison=summary(groups,['passBoard','effects','final']),
        byPassCount=dict(sorted(Counter(sum(r['passBoard'] for r in g.values()) for g in groups.values()).items())))
path=base/'coverage74'/('diversity-'+slug+('-'+'-'.join(names) if len(names)<6 else '')+'.json')
if not path.exists():
    with path.open('x') as f:json.dump(result,f,indent=2);f.write('\n')
assert json.loads(path.read_bytes())==json.loads(json.dumps(result))
print(slug,result['rows'],result['boards'],{k:x['distinct'] for k,x in result['comparison'].items()},result.get('byPassCount'))
print('varying', {k:sum(v for n,v in x['perBoard'].items() if n>1) for k,x in result['comparison'].items()})
