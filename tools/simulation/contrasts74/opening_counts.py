"""Audit the first two words independently of the availability of gold pointers."""
from collections import Counter,defaultdict
from pathlib import Path
import gzip,json,re,hashlib
from schedule import data,logs,digest,read,dump,save

top=data/'contrasts74/revision77'
receipts=data/'backward31/subscription'
plans={p['id']:p for p in map(json.loads,gzip.open(top/'plans.jsonl.gz'))}
rollup=defaultdict(Counter)
openers=defaultdict(lambda:defaultdict(Counter))
sayings=Counter()
words=Counter()
cases=[]
index=read(top/'replayed/contrast.json')['packets']
for packet,info in zip(map(json.loads,(top/'order.jsonl').open()),index,strict=True):
    writer=packet['campaign']
    path=receipts/writer/f"part-{packet['part']}.jsonl"
    assert hashlib.sha256(path.read_bytes().strip()).hexdigest()==info['sourceHash']
    receipt=read(path)
    items=receipt.get('output')
    if not items:
        raw=receipt['raw']
        for q in info['receiptCorrections']:
            old,new=q['from'],q['to']
            pattern=r'"say":("(?:[^"\\]|\\.)*")\.replace\("'+old+'","'+new+r'"\)'
            def sub(match):
                body=json.loads(match.group(1))
                assert body.count(old)==1
                return '"say":'+json.dumps(body.replace(old,new),ensure_ascii=False)
            raw,n=re.subn(pattern,sub,raw)
            assert n==1
        items=json.loads(raw)['messages']
    assert len(items)==len(receipt['ids'])
    for i,(tag,r) in enumerate(zip(receipt['ids'],items,strict=True)):
        assert r['key']==i and tag in plans
        p=plans[tag]
        group=rollup[writer]
        group['situations']+=1
        turns=[v.strip() for v in r['say'].split('|||')]
        group['messages']+=len(turns)
        group['wrongTurnCount']+=len(turns)!=len(p['trail'])
        group['words']+=sum(len(t.split()) for t in turns)
        sayings[r['say']]+=1
        words.update(t.casefold() for t in turns)
        if p['zone']!='B':continue
        pair=' '.join(re.findall(r"[\w'’]+",turns[0].casefold())[:2])
        topic=p['guide']['first']
        openers[writer][topic][pair]+=1
        cases.append(dict(id=tag,topic=topic,campaign=writer,first=pair))
summary={}
for campaign,rows in sorted(openers.items()):
    summary[campaign]={}
    for topic,c in sorted(rows.items()):
        phrase,count=c.most_common(1)[0]
        summary[campaign][topic]=dict(n=c.total(),distinct=len(c),mostCommon=phrase,count=count)
    print(campaign,dict(rollup[campaign]),summary[campaign].get('inspect colour'),summary[campaign].get('inspect shape'))
assert len(cases)==6000 and sayings.total()==len(plans)
folder=logs/'order74'
output=b''.join((json.dumps(row,ensure_ascii=False)+'\n').encode() for row in cases)
save(folder/'openings.jsonl.gz',gzip.compress(output,mtime=0))
dump(folder/'language.json',dict(plans=digest(top/'plans.jsonl.gz'),replay=digest(top/'replayed/contrast.json'),
     authorLedgers=rollup,openings=summary,openingRecords=hashlib.sha256(output).hexdigest(),
     exactSituationText=dict(occurrences=sayings.total(),distinct=len(sayings)),
     caseInsensitiveMessage=dict(occurrences=words.total(),distinct=len(words))))
