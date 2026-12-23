"""Inspect final reversals against frozen reference labels, outside inference."""
import gzip
import json
from collections import Counter
from pathlib import Path

root=Path(__file__).resolve().parents[3]
source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/sketch127/replay'
folder=root/'runs/continuation160'
archive=root/'runs/sketch139'

def read(p):
    with gzip.open(p) as f:
        yield from map(json.loads,f)

def inspect(trace,plan):
    result={}
    scene=trace.get('scene',{})
    nodes={o['id']:o['label'] for o in scene.get('objects',[])}
    calls={}
    for part,step in enumerate(trace.get('steps',[])):
        if step.get('error'):continue
        for c in step.get('receipts',[]):
            if c['type']=='tool.draw-arrow' and c['status']=='changed':
                for key in c['rows']:
                    if key in nodes:calls[key]=(part,c['resolution'])
    edges={(nodes[o['start']],nodes[o['end']]):o for o in scene.get('objects',[]) if o['kind']=='edge'}
    for a,b in plan['arrows']:
        if (a,b) in edges or (b,a) not in edges or [b,a] in plan['arrows']:continue
        edge=edges[b,a]
        index=to_letter(plan,a)+to_letter(plan,b)
        part,r=calls[edge['id']]
        h=r['hint']
        emitted=r['resolved']
        assert (emitted['from'],emitted['to'])==(edge['start'],edge['end'])
        same=(h['from'],h['to'])==(emitted['from'],emitted['to'])
        result[index]=dict(part=part,raw='reversed' if same else 'duplicate' if h['from']==h['to'] else 'correct',
            decision=r['decision'],reason=r['reason'],used=r['used'])
    return result

def to_letter(plan,name):return chr(65+plan['nodes'].index(name))

def extract():
    grades={q['id']:q for q in read(folder/'graded.jsonl.gz')}
    for n in range(96):
        def rows(d,t):return read(d/f'part-{n}.{t}.jsonl.gz')
        source_rows={r['id']:r for r in read(source/f'part-{n}.jsonl.gz')}
        for p,b,a in zip(rows(archive/'cache/targets','grade'),rows(archive/'sketch127','actual'),rows(folder/'whole','actual'),strict=True):
            key=p['id']
            grade=grades[key]
            assert b['id']==a['id']==key
            group=grade['divided']
            if not any(grade[r].get('reverse') for r in ['sketch127','whole']):continue
            r=source_rows[key]
            assert r['fold']!='train'
            raw=r['say']
            vals=raw
            for name in sorted(p['nodes'],key=len,reverse=True):
                vals=vals.replace(name,'['+to_letter(p,name)+']')
            out=dict(id=key,divided=group,labels=p['nodes'],short=vals,text=raw)
            for name,z in [('sketch127',b),('whole',a)]:
                out[name]=inspect(z['whole'],p)
                assert len(out[name])==grade[name]['reversedEdges']
            yield out

def counts(data):
    for part in [True,False]:
        for arm in ['sketch127','whole']:
            group=[r[arm] for r in data if r['divided']==part and r[arm]]
            tally=Counter((a['raw'],a['reason']) for row in group for a in row.values())
            print(part,arm,len(group),sum(tally.values()),tally)

if __name__=='__main__':
    data=list(extract())
    counts(data)
    path=folder/'direction.jsonl.gz'
    body=''.join(json.dumps(a,ensure_ascii=False)+'\n' for a in data).encode()
    if path.exists():assert gzip.decompress(path.read_bytes())==body
    else:path.write_bytes(gzip.compress(body,mtime=0))
    keys={}
    for line in Path(__file__).with_name('readings.tsv').read_text().splitlines()[1:]:
        key,edge,c=line.split('\t')
        assert (key,edge) not in keys and c in {'D','F','I','U','X'}
        keys[key,edge]=c
    assert set(keys)=={(r['id'],pair) for r in data if r['divided'] for pair in set(r['sketch127'])|set(r['whole'])}
    for arm in ['sketch127','whole']:
        parts=[r for r in data if r['divided'] and r[arm]]
        print(arm,Counter(keys[r['id'],pair] for r in parts for pair in r[arm]))
