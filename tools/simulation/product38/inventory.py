"""Finite symbolic product of the installed policy contract. No inference or user wording."""
from collections import Counter,defaultdict
from itertools import product
from pathlib import Path
import csv,gzip,hashlib,io,json,sys
root=Path(__file__).resolve().parents[3]
out=root/'tests/lineage/simulation/product38'
load=lambda p:json.loads(p.read_bytes())
sha=lambda b:hashlib.sha256(b).hexdigest()
menu=load(out/'menu.json')
# A wire class, an individual public value and the identity of an addressed object
# are three different dimensions. Preserve all three without expanding literal text.
subjects={'draw.node','draw.group','draw.edge','draw.object','draw.selection','dialog.subject',
          'dialog.address','profile.question','profile.observation','knowledge.batch'}
methods=('name','unique-property','position','previous-turn','selection')
matches=('one','many','none')
lookup=[m+'/'+n for m,n in product(methods,matches)]
constants=defaultdict(list)
for v in menu['constants']:constants[v['type']].append(v['id'])
def save(path,body):
    if path.exists() or '--check' in sys.argv:assert path.read_bytes()==body,path
    else:
        with path.open('xb') as f:f.write(body)
def table(path,header,rows):
    buff=io.StringIO()
    wr=csv.writer(buff,delimiter='\t',lineterminator='\n')
    wr.writerow(header)
    wr.writerows(rows)
    b=buff.getvalue().encode()
    if path.endswith('.gz'):
        temp=io.BytesIO()
        with gzip.GzipFile(fileobj=temp,mode='wb',mtime=0) as f:f.write(b)
        b=temp.getvalue()
    save(out/path,b)
def patterns():
    for op in menu['operations']:
        if op['index']==0:continue
        fields=op['slots']
        for types in product(*(s['types'] for s in fields)):
            slots=dict(zip((s['key'] for s in fields),types,strict=True))
            key=op['op']+'('+','.join(k+'='+t for k,t in slots.items())+')'
            yield dict(key=key,op=op['op'],owner=op['owner'],slots=slots,
                       refs={k:t for k,t in slots.items() if t in subjects},
                       status='registry-disabled' if op.get('error') else 'wanted')
def equality(a,b=None):
    # Restricted growth strings enumerate every partition once. Only addresses of the
    # same concrete wire class can be identical. Slot names remain ordered.
    roles=[(part+'.'+k,t) for part,x in [('a',a),('b',b)] if x for k,t in x['refs'].items()]
    def rec(i,types,ids):
        if i==len(roles):
            left={n for (s,_),n in zip(roles,ids) if s.startswith('a.')}
            right={n for (s,_),n in zip(roles,ids) if s.startswith('b.')}
            reuse='n/a' if not left or not right else 'shared' if left&right else 'disjoint'
            yield ','.join(s+'='+str(n) for (s,_),n in zip(roles,ids)) or '-',reuse
        else:
            kind=roles[i][1]
            for j,t in enumerate(types):
                if t==kind:yield from rec(i+1,types,ids+[j])
            yield from rec(i+1,types+[kind],ids+[len(types)])
    yield from rec(0,[],[])
def slot_options(p):
    for k,t in p['slots'].items():
        # An exposed wire of this type may come from state, the current SOP reading or a
        # prior call. Dynamic is a symbolic candidate, not a promise it exists in a world.
        yield k,tuple(constants[t])+('@'+t,)
def plan_stream(all_patterns):
    for spec in all_patterns:
        for alias,_ in equality(spec):yield spec['key'],'-',alias,'n/a',spec['status']
    for a,b in product(all_patterns,repeat=2):
        status='wanted' if a['status']==b['status']=='wanted' else 'registry-disabled'
        for alias,relation in equality(a,b):
            yield a['key'],b['key'],alias,relation,status
def catalog():
    pp=list(patterns())
    assert len({p['key'] for p in pp})==len(pp)
    assert {p['op'] for p in pp}=={o['op'] for o in menu['operations'][1:]}
    return pp
def reference_stream(rows):
    for p in rows:
        for k,t in p['refs'].items():
            for style,count in product(methods,matches):
                requirement='resolve' if count=='one' else 'needs-context-or-clarification'
                yield p['key'],k,t,style,count,requirement,p['status']
def main():
    pp=catalog()
    rows=list(plan_stream(pp))
    assert len(rows)==len(set(rows))
    refs=list(reference_stream(pp))
    branches=Counter('single' if b=='-' else rel for a,b,roles,rel,s in rows)
    assert len({(a,b) for a,b,_,_,_ in rows if b!='-'})==len(pp)**2
    groups=Counter(p['owner'] or 'disabled' for p in pp)
    counts=Counter(p['owner'] or 'disabled' for p in menu['operations'][1:])
    table('patterns.tsv',['contract','module','decision','object slots','status'],
          [(p['key'],p['owner'] or 'disabled',p['op'],','.join(p['refs']) or '-',p['status']) for p in pp])
    table('domains.tsv',['contract','slot','type','candidate','status'],
          [(p['key'],slot,p['slots'][slot],member,p['status']) for p in pp for slot,domain in slot_options(p) for member in domain])
    table('references.tsv',['contract','slot','type','method','matches','needed','status'],refs)
    table('plans.tsv.gz',['first','second','identity','reuse','status'],rows)
    table('pairs.tsv',['first','second','patterns','shared','disjoint','not comparable','status'],
          pair_counts(rows))
    data=dict(menu=sha((out/'menu.json').read_bytes()),operations=counts,stop=menu['operations'][0]['op'],typed=groups,
        typedSingle=len(pp),typedPairs=len(pp)**2,identityPatterns=branches,referenceRows=len(refs),
        byStatus=dict(Counter(t[-1] for t in rows)),ownerExclusions=[],verifiedTrainingQuota=None,
        meaning='Structural enumeration only. No type match proves a successful transaction or a training example.')
    save(out/'totals.json',(json.dumps(data,indent=2)+'\n').encode())
    print(data)
def pair_counts(rows):
    agg=defaultdict(Counter)
    for a,b,roles,relation,status in rows:
        if b!='-':agg[a.split('(')[0],b.split('(')[0],status][relation]+=1
    for (a,b,status),counts in sorted(agg.items()):
        yield a,b,sum(counts.values()),counts['shared'],counts['disjoint'],counts['n/a'],status
def expand(first,second=None,values=False):
    # Lazy expansion of the reference cross product and optionally each public argument.
    by_id={p['key']:p for p in catalog()}
    a=by_id[first]
    b=by_id[second] if second else None
    keys=[(part+'.'+slot,lookup) for part,spec in [('a',a),('b',b)] if spec for slot in spec['refs']]
    if values:
        keys.extend((part+'.'+slot+'.address',domain) for part,spec in [('a',a),('b',b)] if spec for slot,domain in slot_options(spec))
    for alias,relation in equality(a,b):
        for choices in product(*(v for k,v in keys)):
            yield dict(first=first,second=second,identity=alias,reuse=relation,
                dimensions=dict(zip((k for k,v in keys),choices,strict=True)))
if __name__=='__main__':
    if '--expand' in sys.argv:
        params=[s for s in sys.argv[1:] if not s.startswith('--')]
        for row in expand(*params,values='--values' in sys.argv):print(json.dumps(row))
    else:main()
