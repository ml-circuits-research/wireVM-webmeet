"""Freeze ordered drawing identities from product38 before opening any writer or executor."""
import csv,gzip,json
from collections import Counter,defaultdict
from hashlib import sha256
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[3]
ledger=root/'tests/lineage/simulation'
out=ledger/'pairs39'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/pairs39'
out.mkdir(exist_ok=True)
data.mkdir(exist_ok=True)

def save(path,payload):
    if path.exists() or '--check' in sys.argv:
        assert path.read_bytes()==payload
    else:
        with path.open('xb') as f:
            f.write(payload)

def table(name):
    src=ledger/'product38'/name
    with (gzip.open(src,'rt') if name.endswith('.gz') else src.open()) as f:
        return list(csv.DictReader(f,delimiter='\t'))

def drawing(t):
    return t['first'].startswith('tool.draw-') and t['second'].startswith('tool.draw-')

singles=ledger/'drawPlans38/rows.jsonl'
pool=defaultdict(list)
for t in map(json.loads,singles.read_bytes().splitlines()):
    if t['valid'] and t['subtype'].get('property') not in {'startcap','endcap','routing'}:
        pool[t['key']].append(t)
rows=[r for r in table('plans.tsv.gz') if drawing(r)]
expected={(r['first'],r['second']):int(r['patterns']) for r in table('pairs.tsv') if drawing(r)}
assert len(expected)==45**2 and sum(expected.values())==len(rows)==6080
def classify(t):
    first,second=[t[k] for k in ('first','second')]
    a,b=[v.split('(')[0].removeprefix('tool.draw-') for v in (first,second)]
    ids={k:int(v) for k,v in (part.split('=') for part in t['identity'].split(',') if part!='-')}
    candidates=[]
    for prefix,key,op in [('a.',first,a),('b.',second,b)]:
        accepted=pool[key]
        if op in ('arrow','pair','swap','place'):
            accepted=[row for row in accepted if
                (len({v for k,v in ids.items() if k.startswith(prefix)})==1)==(row['identity']=='same')]
        candidates.append([row['id'] for row in accepted])
    def reason():
        if 'draw.object' in first+second:
            return 'abstract object handle'
        if not all(candidates):
            return 'no single-action witness for the required types or equality'
        if {a,b}&{'undo','redo','reset','explain','cancel','complete-link'}:
            return 'requires an earlier transaction or pending state'
        if a in {'help','examples','inspect','count','inventory','export','ask','ask-link','find'}:
            if not (a=='find' and b in {'ask','ask-link'}):
                return 'earlier reply not delivered by a two-call drawing transaction'
        if a in {'pair','all','include'} and b not in {'include','layout','group'}:
            return 'first selection is not consumed by second call'
        if a=='select' and b not in {'ask','ask-link','find','count','inventory','inspect','export','help','examples'}:
            return 'first selection overwritten before reply'
        if b=='clear':
            return 'second clear erases first effect'
        if a in ('delete','remove','ungroup') and t['reuse']=='shared':
            return 'first removes referenced object'
        return None
    return dict(id='pair39-'+sha256(json.dumps(t,sort_keys=True).encode()).hexdigest()[:16],
                first=a,second=b,types=[first,second],reuse=t['reuse'],ids=ids,status=reason())
plans=list(map(classify,rows))
assert len({t['id'] for t in plans})==len(plans)
assert Counter(('tool.draw-'+t['first'],'tool.draw-'+t['second']) for t in plans)==expected
raw=b''.join((json.dumps(t,separators=(',',':'))+'\n').encode() for t in plans)
save(data/'design.jsonl.gz',gzip.compress(raw,mtime=0))
summary=dict(ordered=len(expected),patterns=len(plans),width=8,
            inventory=sha256(raw).hexdigest(),dependencies={p.name:sha256(p.read_bytes()).hexdigest() for p in
            [ledger/'product38/pairs.tsv',ledger/'product38/plans.tsv.gz',singles]},
            disposition=Counter(t['status'] or 'attempt' for t in plans))
save(out/'design.json',(json.dumps(summary,sort_keys=True,indent=2)+'\n').encode())
print(summary)
