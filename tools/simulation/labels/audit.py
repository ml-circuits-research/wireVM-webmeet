"""Recount decisions from complete replays, including partially rated turns."""
import gzip
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

root=Path(__file__).resolve().parents[4]/'sop-llm-dataset'
data=root/'datasets/common/simulation'
folder=data/'annotations/profile-v1'
target=data/'audits/consensus-v1'
sha=lambda b:hashlib.sha256(b).hexdigest()
def archive(name):
    p=data/'batches'/name
    m=json.loads((p/'manifest.json').read_bytes())
    b=gzip.decompress((p/'records.jsonl.gz').read_bytes())
    assert m['policyDecisions'] is False and sha(b)==m.get('sha256',m.get('digest'))
    items=b.splitlines()
    assert [sha(line) for line in items]==[r['hash'] for r in m['reports']]
    return list(map(json.loads,items)),sha(b)
old,source=archive('profile-v1')
new,body=archive('consensus-v1')
notes=(folder/'consensus.jsonl').read_bytes()
stats=json.loads((folder/'summary.json').read_bytes())
assert sha(notes)==stats['records']
records=[json.loads(line) for line in notes.splitlines()]
def rows(sessions):
    for v in sessions:
        assert v['accepted'] and v['split']=='train' and len(v['turns'])==5
        for t in v['turns']:
            yield v['visitor'],t
prior=json.loads((data/'audits/profile-v1/report.json').read_bytes())
keys=sorted(prior['directions'])
assert len(keys)==54
def values(t):
    result={}
    for step in t['steps']:
        c=step['call']
        if 'axis' in c['args']:
            axis=c['args']['axis'].split('.')[1]
            assert axis in keys and axis not in result
            result[axis]=int(c['args']['score'].split('.')[1])
    return result
summary=[]
transitions=Counter()
for (v,t),(w,q),r in zip(rows(old),rows(new),records,strict=True):
    assert v==w==r['visitor'] and q['index']==t['index']==r['index']
    assert (t['say'],t['syntax'],t['open']['prompt'],t['response'])==(q['say'],q['syntax'],q['open']['prompt'],q['response'])
    assert r['complete']==q['complete']
    assert q['steps'][0]['call']['type']=='tool.profile-close' and q['steps'][-1]['call']['type']=='tool.profile-ask'
    a,b=values(t),values(q)
    assert b=={item[0]:item[1] for item in r['ratings']}
    for k in a.keys()|b.keys():
        transitions['added' if k not in a else 'lost' if k not in b else 'sameDirection'
            if (a[k]-3)*(b[k]-3)>0 else 'reversed']+=1
    summary.append(dict(id=v,turn=t['index'],old=a,now=b,known=q['complete'],asked=t['open']['axis'],
                       sequence=' '.join(s['call']['type'][5:] for s in q['steps'])+' STOP',end=len(q['steps'][-1]['outputs'])+q['steps'][-1]['at']+2))
def count(batch,field='now'):
    poles={k:dict(low=0,high=0) for k in keys}
    n=0
    for r in batch:
        for axis,value in r[field].items():
            poles[axis]['low' if value<3 else 'high']+=1
            n+=1
    return dict(visitors=len({r['id'] for r in batch}),turns=len(batch),observations=n,
        askedAxisPresent=sum(r['asked'] in r[field] for r in batch),outsideAskedAxis=sum(
            len(r[field].keys()-{r['asked']}) for r in batch),low=sum(p['low'] for p in poles.values()),
        high=sum(p['high'] for p in poles.values()),perReply=n/len(batch) if batch else None,
        counts=Counter(len(r[field]) for r in batch),directions=poles,
        missing=[k+'/'+direction for k,p in poles.items() for direction,m in p.items() if not m])
agreed=count(summary)
complete=count([r for r in summary if r['known']])
assert agreed['observations']==stats['direct']+stats['inferred']
assert complete['turns']==stats['complete']
assert complete['counts'].get(0,0)==stats['bothEmpty']
report=dict(split='train',source=source,archive=body,annotations=sha(notes),
    original=count(summary,'old'),agreed=agreed,complete=complete,changes=transitions,
    afterFirst=count([r for r in summary if r['turn']>1]),byPosition={i:Counter(len(r['now']) for r in summary if r['turn']==i) for i in range(1,6)},
    programs=Counter(r['sequence'] for r in summary),maxPositions=max(r['end'] for r in summary),
    overlap=prior['overlap'],sharedVisitorIDs=prior['sharedVisitorIDs'],
    note='Same questions and replies as profile-v1, verified individually. Only the labels and replayed worlds differ.')
text=json.dumps(report,indent=2,sort_keys=True)+'\n'
if sys.argv[1:]==['--write']:
    target.mkdir()
    (target/'report.json').write_text(text)
else:
    assert sys.argv[1:]==['--check'] and (target/'report.json').read_text()==text
print({k:{j:report[k][j] for j in ['turns','low','high','askedAxisPresent','outsideAskedAxis','missing']} for k in ['original','agreed','complete']})
print('Changes',transitions)
