"""Check all ordered pairs and export fully executed training briefs to the author queue."""
from pathlib import Path
import gzip,json,sys
from collections import Counter,defaultdict
from hashlib import sha256
from itertools import chain
root=Path(__file__).resolve().parents[3]
ledger=root/'tests/lineage/simulation/pairs39'
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/pairs39'
out=root/'runs/pairs39'
out.mkdir(parents=True,exist_ok=True)
width=json.loads((ledger/'design.json').read_text())['width']
lanes=int(sys.argv[1])
def save(file,raw):
    if file.exists():
        assert file.read_bytes()==raw
    else:
        with file.open('xb') as f:
            f.write(raw)
    return sha256(raw).hexdigest()
def lines(file):
    with gzip.open(data/file,'rb') as f:
        yield from map(json.loads,f)
def todisk(path,payload):
    return save(path,(json.dumps(payload,indent=2,sort_keys=True)+'\n').encode())
design={t['id']:t for t in lines('design.jsonl.gz')}
parents=list(design)
forms=defaultdict(Counter)
trials=defaultdict(Counter)
good={}
stamps=set()
totals=Counter()
operations=defaultdict(Counter)
counts=Counter()
lengths=Counter()
briefs=[]
files={}
for lane in range(lanes):
    for kind in ['attempts','typed']:
        name=f'{kind}-{lane}.jsonl.gz'
        files[name]=sha256((data/name).read_bytes()).hexdigest()
    for q in lines(f'attempts-{lane}.jsonl.gz'):
        i=q['index']
        p=parents[i]
        assert p==q['parent'] and i%lanes==lane and not design[p]['status']
        assert 0<=q['v']<width
        assert trials[p][q['v']]==q['trial'] and q['trial']<4
        trials[p][q['v']]+=1
        item=p+'-'+str(q['v'])
        assert item not in good
        if q['stage']=='ok':
            assert q['scene'] not in stamps
            stamps.add(q['scene'])
            good[item]=q['witness']
        else:
            totals[q['stage']+' / '+q['reason']]+=1
    with gzip.open(data/f'typed-{lane}.jsonl.gz','rb') as f:
        for line in f:
            w=json.loads(line)
            p=w['parent']
            assert good.pop(w['id'])==sha256(line.rstrip(b'\n')).hexdigest()
            a,b=w['indices']
            assert b==a+1
            pattern=design[p]
            assert [q['type'] for q in w['calls'][a:b+1]]==['tool.draw-'+pattern[k] for k in ('first','second')]
            ids={}
            positions={}
            for name,same in pattern['ids'].items():
                letter,slot=name.split('.')
                target=w['calls'][a if letter=='a' else b]['args'][slot]
                assert ids.setdefault(same,target)==target and positions.setdefault(target,same)==same
            assert len(ids)==len(positions)
            forms[p][w['form']]+=1
            counts[w['form']]+=1
            lengths[len(w['calls'])]+=1
            counts['newHandle']+=bool(w['added'])
            counts['active']+=bool(w['focus'])
            counts['shared']+=pattern['reuse']=='shared'
            assert not any(k in w['brief'] for k in ['calls','indices','reply','provided'])
            briefs.append(w['brief'])
    assert not good
assert len(stamps)==len(briefs)==len({q['id'] for q in briefs})
status=Counter()
coverage=Counter()
ledgerRows=[]
for p,t in design.items():
    n=sum(forms[p].values())
    if not t['status']:
        assert len(trials[p])==width
    assert n<=width
    label=t['status'] or ('complete' if n==width else 'partial' if n else 'no accepted execution')
    status[label]+=1
    coverage[n]+=1
    operations[(t['first'],t['second'])][label]+=1
    ledgerRows.append({'parent':p,'first':t['first'],'second':t['second'],'status':label,'forms':forms[p],
                       'attempts':sum(trials[p].values()),'requested':width,'accepted':n})
assert len(operations)==2025
cert=save(ledger/'coverage.jsonl.gz',gzip.compress(b''.join((json.dumps(t,separators=(',',':'))+'\n').encode()
                            for t in ledgerRows),mtime=0))
briefs.sort(key=lambda b:sha256(b['id'].encode()).digest())
encoded=b''.join((json.dumps(b,separators=(',',':'),ensure_ascii=False)+'\n').encode() for b in briefs)
operationsCovered=sum(bool(d['partial']+d['complete']) for d in operations.values())
prompt=save(out/'system.txt',Path(__file__).with_name('system.txt').read_bytes())
order=save(out/'briefs.jsonl',encoded)
stats=dict(ordered=len(operations),orderedCovered=operationsCovered,patterns=len(parents),status=status,
           attempts=len(briefs)+sum(totals.values()),rejections=totals,worlds=len(stamps),forms=counts,
           lengths=lengths,coverage=coverage,files=files,certificate=cert,system=prompt,briefs=order)
todisk(ledger/'summary.json',stats)
print({k:v for k,v in stats.items() if k not in ('files','rejections')})
print('Frequent rejections',totals.most_common(12))
