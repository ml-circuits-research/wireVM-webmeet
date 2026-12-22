"""Compact ledger of every supported and unsupported nonredundant ordered structure."""
from coverage import SOURCES,coverage,key
from goals import OUT,jsonl,write

orders,effects,_=coverage()
assert jsonl(orders)==(OUT/'orders.jsonl').read_bytes()
assert jsonl(effects)==(OUT/'effects.jsonl').read_bytes()
index={}
for row in orders:
    if row['outcome'] not in ('single','pair','sameEffectDifferentOrder'):
        continue
    k=key(row['pattern'],'structure')
    counts={s:row['support'][s]['structure'] for s in SOURCES}
    rec=index.setdefault(k,dict(pattern=k,relation=row['relation'],orders=0,goals=[],counts=counts))
    assert rec['counts']==counts and rec['relation']==row['relation']
    rec['orders']+=1
    if row['target'] not in rec['goals']:
        rec['goals'].append(row['target'])
assert sum(v['orders'] for v in index.values())==308
write(OUT/'patterns.jsonl',jsonl(index.values()))
