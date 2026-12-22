"""Pre-fit overlap inventory for accepted response48 visitor turns."""
from pathlib import Path
from collections import Counter
import re, json, hashlib, gzip

repo = Path(__file__).resolve().parents[3]
base = repo.parent/'sop-llm-dataset/datasets/common/simulation/batches'
cases = repo.parent/'nlu-demo/benchmarks/webmeet/cases'
out = repo/'tests/lineage/simulation/response48'
sources = {}
def data(path):
    raw = path.read_bytes()
    sources[str(path.relative_to(repo.parent))] = hashlib.sha256(raw).hexdigest()
    return gzip.decompress(raw) if path.suffix=='.gz' else raw
def rows(path):
    return map(json.loads, data(path).splitlines())
def norm(s):
    return ' '.join(re.findall(r'\w+',s.casefold()))

seen = set()
for kind in ('infer','refusal','neutral'):
    for r in rows(base/'conversationPlans38'/kind/'records.jsonl.gz'):
        if r['accepted']:
            seen.add(norm(r['turns'][-1]['say']))
dev = {norm(r['say']) for r in json.loads(data(cases/'context/profile31/replies.json'))['result']}
dev.update(norm(r['answer']) for r in rows(cases/'context/questions.jsonl'))
for name in ['context/stories35/messages','axes/fresh','conversations/discovery','conversations/adaptive','conversations/knowledge','conversations/mixed','conversations/implicit']:
    dev.update(norm(t['say']) for r in rows(cases/(name+'.jsonl')) for t in r['turns'] if 'say' in t)
for _,a,b in json.loads(data(cases/'axes/contrasts.json')):
    dev.update([norm(a),norm(b)])
dev.update(norm(t['say']) for r in json.loads(data(cases.parents[2]/'docs/demos.json')) for t in r['turns'])
report={}
for kind in ('entry','neutral','refusal','infer'):
    path=base/'response48'/kind
    docs=list(rows(path/'records.jsonl.gz'))
    meta=json.loads(data(path/'summary.json'))
    assert meta['archive']==sources[str((path/'records.jsonl.gz').relative_to(repo.parent))]
    keep=[r for r in docs if r['accepted']]
    assert len(keep)==meta['total']['admitted']
    assert all(r['split']=='train' and not r['policyUsed'] and r['spoken'] and r['reachable'] for r in keep)
    for r in keep:
        assert r['turns'][-1]['syntax']
        if kind!='entry':
            assert r['turns'][0]['calls'][0]['type']=='tool.profile-ask'
            assert r['turns'][0]['reply'] and r['turns'][1]['context']['turns']==['user','assistant']
    visitor={r['id']:norm(r['turns'][-1]['say']) for r in keep}
    public=[r for r in keep if visitor[r['id']] in dev]
    quarantine=sorted({r['parent'] for r in public})
    report[kind]=dict(total=len(docs),accepted=len(keep),distinct=len(set(visitor.values())),
        sameEarlierText=sum(v in seen for v in visitor.values()),developmentMatches=[r['id'] for r in public],
        quarantine=quarantine,affectedRows=sum(r['parent'] in quarantine for r in keep),
        byIntent=Counter(r['parent'].split('.')[-1] for r in keep) if kind=='entry' else {})
print(report)
buf=json.dumps(dict(results=report,sources=sources),indent=2)+'\n'
target=out/'exposure.json'
if target.exists():assert target.read_text()==buf
else:
    with target.open('x') as f:f.write(buf)
