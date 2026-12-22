"""Offline training similarity and availability. Does not read sealed text or predict actions."""
from collections import Counter, defaultdict
from pathlib import Path
import gzip,json,re,statistics
from hashlib import sha256

repo=Path(__file__).resolve().parents[3]
diag=repo/'tests/lineage/simulation/lookup41'
saved=diag/'balanced45'
web=repo.parent/'nlu-demo/benchmarks/webmeet'
short=web/'cases/context/invariance35'
modes=['toolVSS','wireVSS']
def sha(b):return sha256(b).hexdigest()
def read(p):return json.loads(p.read_bytes())
def rows(p):
    with (gzip.open(p) if p.suffix=='.gz' else p.open('rb')) as f:yield from map(json.loads,f)
def save(path,data):
    if path.exists():assert path.read_bytes()==data
    else:
        with path.open('xb') as f:f.write(data)
def js(x):return sha(json.dumps(x,ensure_ascii=False,separators=(',',':')).encode())
def literal(x):
    parts=x.removeprefix('literal.').split('_')
    return (parts[0].encode()+b''.join(bytes([int(v[:2],16)])+v[2:].encode() for v in parts[1:])).decode()
def key(c):
    a=c['args']
    return (c['type'],a.get('property'),a.get('direction'))
def kind(calls):return tuple(key(c) for c in calls if c['type']!='tool.draw-find')
def shape(s):
    # Preserve SOP wire order, fields, relations, atom values and coreference.
    ids={}
    masked=re.sub(r'"(?:[^"\\]|\\.)*"','""',s)
    return re.sub(r'([@$])([A-Za-z0-9_.-]+)',lambda m:m[1]+str(ids.setdefault(m[2],len(ids))),masked)
def words(s):return tuple(re.findall(r'\w+',s.casefold()))
def normalize(text,calls,objects):
    lookup={o['id']:o.get('label','') for o in objects}
    refs=[lookup.get(c['args'][k],'') for c in calls for k in ['from','to','target'] if k in c['args']]
    terms={words(x):'label' for x in lookup.values() if x}
    for c in calls:
        for k,v in c['args'].items():
            if k!='query' and v.startswith('literal.'):terms[words(literal(v))]='value'
    tokens=words(text)
    found=set()
    widths=sorted({len(x) for x in terms if x},reverse=True)
    masked=[]
    i=0
    while i<len(tokens):
        for size in widths:
            frag=tokens[i:i+size]
            if frag in terms:
                masked.append('@'+terms[frag])
                found.add(frag)
                i+=size
                break
        else:
            masked.append(tokens[i])
            i+=1
    return tuple(masked),tuple(len(words(x)) for x in refs),all(x and words(x) in found for x in refs)
def prep_transfer(r):
    result=[]
    for g in r['goals']:
        action=g['action']
        name={'colour':'draw-set','arrow':'draw-arrow','remark':'dialog-reply','inspect':'draw-inspect'}[action]
        target='obj'+str(1+g['target']) if 'target' in g else ''
        args={'target':target}
        if action=='colour':args.update(property='p.colour',value='literal.'+g['value'])
        if action=='arrow':args={'from':target,'to':'obj'+str(1+g['to'])}
        if action=='remark':args={}
        result.append(dict(type='tool.'+name,args=args))
    return result
availability={x['id']:x for x in read(saved/'available.json')['results']}
checks=[]
def add(panel,i,say,syntax,calls,objects,group):
    masked,ref,named=normalize(say,calls,objects)
    assert availability[i]['syntax']==sha(syntax.encode())
    checks.append(dict(panel=panel,id=i,text=say,syntax=shape(syntax),family=kind(calls),names=ref,named=named,group=group,
        wording=masked,availability=availability[i]))
g={r['id']:r for r in rows(short/'goals.jsonl.gz') if r['arm']=='original'}
for r in rows(short/'inputs.jsonl.gz'):
    if r['arm']!='original':continue
    goal=g[r['id']]
    add('short',r['id'],r['say'],r['syntax'],goal['calls'],r['scene']['objects'],goal['group'])
for r,p in zip(rows(diag/'transfer.jsonl'),rows(diag/'wireVSS-balanced45-transfer.jsonl.gz'),strict=True):
    assert r['id']==p['id']
    add('transfer',r['id'],r['text'],p['syntax'],prep_transfer(r),[dict(o,id='obj'+str(i+1)) for i,o in enumerate(r['objects'])],str(len(r['goals'])))
assert len(checks)==444
requests=defaultdict(list)
for c in checks:requests[c['family']].append(c)
ledger={}
signatures=Counter()
seen=Counter()
full=Counter()
forms=Counter()
wording=Counter()
neighbours=defaultdict(dict)
def features(t):
    return set(zip(t,t[1:]))|{(x,) for x in t}
def consume(name,x):
    cs=x['calls']
    k=kind(cs)
    if k not in requests:return
    seen[k]+=1
    text=x['say']
    full[words(text)]+=1
    pattern=shape(x['syntax'])
    signatures[k,pattern]+=1
    t,ns,label=normalize(text,cs,x['scene']['objects'])
    wording[k,t]+=1
    if not label:return
    forms[k,ns]+=1
    if t not in neighbours[k,ns]:
        neighbours[k,ns][t]=(features(t),dict(id=x['id'],text=text,source=name,author=x['writer']))
for name,item in read(saved/'schedule.json')['sources'].items():
    if not name.startswith('mass38/') or name=='mass38/factsPlans38':continue
    trace=repo/'runs'/name/'input4.jsonl'
    board=repo/'runs'/Path(name).name/'scene.jsonl'
    spec=read(trace.with_suffix('.json'))
    assert sha(trace.read_bytes())==item['trace'] and sha(board.read_bytes())==spec['accepted']
    n=0
    for row,x in zip(rows(trace),rows(board),strict=True):
        assert x['id']==row['id'] and x['split']=='train'
        assert row['input']==js(x['syntax']) and row['labels']==js(x['calls'])
        consume(name,x)
        n+=1
    assert n==item['rows']
    ledger[name]=dict(rows=n,materialized=spec['accepted'],trace=item['trace'])
print('checked',sum(v['rows'] for v in ledger.values()),flush=True)
for c in checks:
    k=c['family']; t=c['wording']; size=c['names']
    candidates=neighbours[k,size]
    q=features(t)
    c.update(sameOperations=seen[k],sameOperationsAndSyntax=signatures[k,c.pop('syntax')],sameMaskedText=wording[k,t],sameNameLengths=forms[k,size],
             sameNormalizedText=full[words(c['text'])])
    if candidates:
        def similarity(entry):
            a=q.intersection(entry[0])
            return len(a)/(len(q)+len(entry[0])-len(a))
        best=max(candidates.values(),key=similarity)
        c['near']={**best[1],'jaccard':similarity(best)}
results={mode:{} for mode in modes}
for mode,d in results.items():
    name=mode+'-mass38-balanced45-731'
    for x in rows(web/'results/context/stories35/controls'/name/'diagram.jsonl'):d[x['id']]=x['pass']
    for x in rows(diag/(mode+'-balanced45-transfer.jsonl.gz')):d[x['id']]=x['base']['flags']['pass']
    assert len(d)==len(checks)
    for c in checks:c[mode]=d[c['id']]
def summarize(cases):
    return dict(n=len(cases),**{m:sum(c[m] for c in cases) for m in modes})
def audit(cases):
    table={'total':summarize(cases)}
    for field in ['sameOperations','sameNameLengths','sameOperationsAndSyntax','sameMaskedText','sameNormalizedText']:
        table[field]=dict(present=summarize([c for c in cases if c[field]]),absent=summarize([c for c in cases if not c[field]]),
                          median=statistics.median(c[field] for c in cases))
    for field in ['allNames','parts','allValues','reference']:
        table[field]=summarize([c for c in cases if c['availability'].get(field)])
    return table
report={'ledger':ledger,'trainingRows':sum(v['rows'] for v in ledger.values())}
for panel in ['short','transfer']:
    group=[c for c in checks if c['panel']==panel]
    report[panel]=audit(group)
    for sub in sorted(set(c['group'] for c in group)):
        report[panel+'/'+sub]=audit([c for c in group if c['group']==sub])
    print(panel,report[panel])
save(saved/'similar.json',(json.dumps(report,indent=2)+'\n').encode())
save(saved/'similar.jsonl.gz',gzip.compress(b''.join((json.dumps(c,ensure_ascii=False)+'\n').encode() for c in checks),mtime=0))
