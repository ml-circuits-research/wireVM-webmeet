"""Independent totals for new pworker Claude Code campaigns."""
from collections import Counter
from pathlib import Path
from hashlib import sha256
import json,sys
data=Path(__file__).resolve().parents[4]/'sop-llm-dataset/datasets/common/simulation/batches/backward31/subscription'
def rows(path):
    return [json.loads(x) for x in path.read_bytes().splitlines()]
def record(path,obj):
    s=json.dumps(obj,indent=2)+'\n'
    if '--check' in sys.argv:
        assert s==path.read_text(),path
    else:
        with path.open('x') as f:f.write(s)
def cost(job):
    u=job.get('usage',{})
    return Counter(calls=1,ms=job['ms'],input=u.get('prompt_tokens',u.get('input_tokens',0)),
                   cacheCreation=u.get('cache_creation_input_tokens',0),cacheRead=u.get('cache_read_input_tokens',0),
                   output=u.get('completion_tokens',u.get('output_tokens',0)),usageReported=int(bool(u)))
def aggregate(lines):
    return dict(sorted(sum((cost(r) for r in lines),Counter()).items()))
def build(campaign):
    path=data/campaign
    src=rows(path/'inputs.jsonl')
    gen=rows(path/'generation.json')[0] if campaign!='retry' else None
    written=[rows(path/f'part-{i}.jsonl')[0] for i in range(len(src))]
    assert all(w['provider']=='claude-code' and 'opus' in w['model'] and w['ids']==s['ids'] for w,s in zip(written,src,strict=True))
    check=rows(path/'jobs/sol-a.outputs.jsonl')
    checker=rows(path/'jobs/sol-a.json')[0]
    assert len(check)==checker['total'] and {r['id'] for r in check}=={checker['id']}
    req={r['id']:r for r in rows(path/'requests.jsonl')}
    verified=rows(path/'verification.jsonl')
    assert len(req)==len(verified)
    accepted=rows(path/'accepted.jsonl')
    assert [r['id'] for r in accepted]==[r['id'] for r in verified if r['accepted']]
    def group(items):
        ok=[t for t in items if t['accepted']]
        return dict(planned=len(items),written=sum(q['authored'] for q in items),
            matched=sum(r['matched'] for r in items),accepted=len(ok),
            parents=len({q['parent'] for q in ok}),shapes=len({q['shape'] for q in ok}),
            sizes=Counter(len(q['operations']) for q in ok),
            statuses=Counter(q['status'] for q in items),uniqueMessages=len({req[r['id']]['say'] for r in ok}))
    w=aggregate(written)
    c=aggregate(check)
    costrow={k:round(v/len(accepted),4) for k,v in dict(generatorMs=gen['ms'] if gen else 0,writerCalls=w['calls'],
            checkerCalls=c['calls'],writerMs=w['ms'],checkerMs=c['ms']).items()}
    summary=dict(split='train',parents='complete',campaign=campaign,summary=group(verified),
        byNodes={i:group([r for r in verified if r['size']==i]) for i in sorted({t['size'] for t in verified})},
        generation=gen,writer=dict(models=Counter(q['model'] for q in written),cost=w),checker=dict(job=checker,cost=c),
        perAccepted=costrow,reader=rows(path/'reader.json')[0])
    if campaign in ('control','balanced'):
        goals={r['parent']:r for r in rows(path/'goals.jsonl')}
        def operation(r):
            call=goals[r['parent']]['branches'][r['branch']]['calls'][0]
            return call['args'].get('property',call['type'])
        def checked(items):
            return {**group(items), 'identified':sum(t.get('manner')==t['how'] for t in items),
                    'reproducedAndIdentified':sum(t['matched'] and t.get('manner')==t['how'] for t in items)}
        summary['summary']=checked(verified)
        summary['byManner']={m:checked([r for r in verified if r['how']==m])
                             for m in sorted({t['how'] for t in verified})}
        summary['byOperation']={k:checked([r for r in verified if operation(r)==k])
                                for k in sorted({operation(t) for t in verified})}
        summary['bySizeAndManner']={f"{s}/{m}":checked([r for r in verified if r['size']==s and r['how']==m])
                                   for s in summary['byNodes'] for m in summary['byManner']}
    summary['files']={str(p.relative_to(path)):sha256(p.read_bytes()).hexdigest() for p in sorted(path.rglob('*.json*')) if p.name!='manifest.json'}
    record(path/'manifest.json',summary)
    print(campaign,summary['summary'],costrow)
for name in sys.argv[1:]:
    if name!='--check':build(name)
