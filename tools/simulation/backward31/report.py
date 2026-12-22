"""Recount backward pilot outcomes and observed pworker costs. No model calls."""
from collections import Counter,defaultdict
from pathlib import Path
from hashlib import sha256
import sys,json
root=Path(__file__).resolve().parents[4]
folder=root/'sop-llm-dataset/datasets/common/simulation/batches/backward31'
def rows(name):
    return [json.loads(line) for line in (folder/name).read_bytes().splitlines()]
def save(name,text):
    if '--check' in sys.argv: assert (folder/name).read_text()==text, name
    else:
        with (folder/name).open('x') as f: f.write(text)
def counts(c):return {k:round(v,3) for k,v in sorted(c.items())}
goals=rows('goals.jsonl')
gen=rows('generation.json')[0]
req={x['id']:x for x in rows('requests.jsonl')}
cases=rows('verification.jsonl')
accepted=rows('accepted.jsonl')
assert [x['id'] for x in cases if x['accepted']]==[x['id'] for x in accepted]
families=defaultdict(list)
costs=defaultdict(Counter)
for row in cases:families[row['parent']].append(row['id'])
assert len(families)==len(goals)==gen['parents']
jobs={}
for task in ('qwen','opus','sol'):
    stem='jobs/'+task+'-a.'
    job=rows(stem+'json')[0]
    batches=rows(stem+'outputs.jsonl')
    assert len(batches)==job['total'] and {b['id'] for b in batches}=={job['id']}
    total=Counter()
    seen=set()
    for b in batches:
        ids=b['ids'] if task=='sol' else sum((families[k] for k in b['ids']),[])
        assert not seen.intersection(ids)
        seen.update(ids)
        u=b.get('usage',{})
        c=Counter(calls=1,ms=b['ms'],withUsage=int(bool(u)),inputTokens=u.get('input_tokens',u.get('prompt_tokens',0)),
                  outputTokens=u.get('output_tokens',u.get('completion_tokens',0)),batchErrors=int('error' in b))
        total.update(c)
        for uid in ids:
            for k,v in c.items(): costs[uid][('check_' if task=='sol' else 'write_')+k]+=v/len(ids)
    jobs[task]=dict(job,totals=counts(total),branches=len(seen))
    assert seen=={k for k,v in req.items() if (not v['error'] if task=='sol' else v['writer']==task)}
def describe(sub):
    n=len(sub)
    keep=[r for r in sub if r['accepted']]
    cc=Counter()
    for r in sub:cc.update(costs[r['id']])
    cc['generator_ms']=gen['ms']*len({r['parent'] for r in sub})/gen['parents']
    ok=[r for r in sub if r['authored']]
    def unique(data):
        return dict(say=len({req[r['id']]['say'] for r in data}),shape=len({r['shape'] for r in data if r.get('shape')}))
    return dict(planned=n,authored=len(ok),uniqueAuthor=unique(ok),matched=sum(r['matched'] for r in sub),
                accepted=len(keep),parents=len({r['parent'] for r in keep}),uniqueAccepted=unique(keep),
                acceptedByBrief=dict(Counter(r['how'] for r in keep)),acceptedCalls=dict(Counter(len(r['operations']) for r in keep)),
                statuses=dict(Counter(r['status'] for r in sub)),
                authorErrors=dict(Counter(r['reason'] for r in sub if not r['authored'])),
                cost=counts(cc),perAccepted=counts({k:v/len(keep) for k,v in cc.items()}) if keep else None)
groups={'all':describe(cases)}
for writer in ['opus','qwen']:
    a=[r for r in cases if r['writer']==writer]
    groups[writer]=describe(a)
    for size in [4,6,10]:groups[writer+str(size)]=describe([r for r in a if r['size']==size])
manifest=dict(split='train',protocol='backward31',jobs=jobs,reader=rows('reader.json')[0],groups=groups)
manifest['sha256']={str(f.relative_to(folder)):sha256(f.read_bytes()).hexdigest() for f in sorted(folder.rglob('*.json*')) if f.name!='manifest.json' and 'subscription' not in f.parts}
save('manifest.json',json.dumps(manifest,indent=2)+'\n')
lines=['# Drawing supervision from complete board changes','','Training only. The table counts requests, including failed attempts. A match requires an independent SOL interpretation to reproduce the entire goal through the executor. Admission also requires SOP reachability, no literal overlap with the public drawing development cases, and success of both siblings of a paired history. All training material is visible to developers.','','| Writer and nodes | Planned | Written | Matched | Admitted | Unique messages | Syntax shapes | Twin pairs |','|---|---:|---:|---:|---:|---:|---:|---:|']
for k,v in groups.items():
    lines.append(f"| {k} | {v['planned']} | {v['authored']} | {v['matched']} | {v['accepted']} | {v['uniqueAccepted']['say']} | {v['uniqueAccepted']['shape']} | {v['accepted']-v['parents']} |")
lines.extend(['','Unique messages and syntax shapes count the admitted final requests. A shape keeps rVSS sentence and wire order, types, slot names, value kinds and references. It masks literal and atomic values. This is a structural diversity measure. The intended reference style is an author brief, with no independent guarantee that every writer followed it.','','## Cost per accepted request','','| Group | Generator ms | Writer calls | Writer ms | Checker calls | Checker ms |','|---|---:|---:|---:|---:|---:|'])
for k,v in groups.items():
    c=v['perAccepted']
    lines.append('| '+k+' | '+' | '.join(str(c[key]) for key in ['generator_ms','write_calls','write_ms','check_calls','check_ms'])+' |')
lines.extend(['','Generator time is allocated uniformly by board. Charge a failed batch too. Split batch costs evenly across its planned branches. Request times include waiting and can overlap. They are neither wall time nor billable computation. [Manifest](manifest.json) gives usage where returned, counts, statuses, pworker IDs and input hashes. No assumption about money per token.','','## Evidence','','[Goals](goals.jsonl) include original boards, changes, and actual previous replies. [Jobs](jobs) preserve every writer and checker prompt and return. [Requests](requests.jsonl) and [readings](readings.jsonl) record the submitted text and pinned rVSS syntax. [Verification](verification.jsonl) retains the decision on every branch. Hashes of raw scenes preserve object key insertion order. Match uses deep equality of the entire scene, independent of key order. [Accepted](accepted.jsonl) alone supplies the first training pilot. The subscription supplements are separate.','','The writer and verifier can agree on an unnatural sentence. The 10-node Opus outages affect comparisons. The original shapes and number of board changes are limited. This is a measure of data production and carries no credit for a VSS prediction.',''])
save('README.md','\n'.join(lines))
