"""Summarize observed pworker usage separately from measured drawing effects."""
from pathlib import Path
from collections import Counter
import json,sys
workspace=Path(__file__).resolve().parents[4]
base=workspace/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription'
out=workspace/'wireVM-webmeet/tests/lineage/simulation/backward31/costs.json'
results={}
source=json.loads(out.read_text()) if '--check' in sys.argv else None
for name in ['retry','memory','multiple','timeline','control','balanced']:
    path=base/name
    counts=json.loads((path/'manifest.json').read_text())
    job=counts['checker']['job']
    key=job['id']
    if source:
        charge=source[name]['usd']
    else:
        data=json.loads((workspace/'.pworker-home/control/jobs'/(key+'.json')).read_text())
        assert data['state']=='completed' and data['stats']['ok']==job['total']
        charge=data['stats']['usd']
    cases=list(map(json.loads,(path/'verification.jsonl').read_bytes().splitlines()))
    results[name]=dict(checker=job['model'],job=key,batches=job['total'],usd=charge,
        cases=len(cases),sceneMatches=sum(r['matched'] for r in cases),admitted=sum(r['accepted'] for r in cases),
        statuses=Counter(r['status'] for r in cases),input=counts['checker']['cost']['input'],
        output=counts['checker']['cost']['output'],subscriptionCalls=counts['writer']['cost']['calls'])
if source:assert source==results
else:
    with out.open('x') as f:json.dump(results,f,indent=2);f.write('\n')
for key in ['cases','usd','sceneMatches','admitted','batches','subscriptionCalls']:
    print(key,round(sum(v[key] for v in results.values()),6))
