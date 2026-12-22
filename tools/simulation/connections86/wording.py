"""Count the actual submitted visitor wording, including failed replays, by writer."""
from collections import Counter, defaultdict
from hashlib import sha256
import gzip, json, re, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'contrasts74'))
from schedule import data, logs, read, dump, digest, save

def check(campaign):
    folder = data/campaign
    index = list(map(json.loads,(folder/'order.jsonl').open()))
    assignments = list(map(json.loads,(folder/'assignments.jsonl').open()))
    proof = read(folder/'replayed/contrast.json')
    body = gzip.decompress((folder/'replayed/contrast.jsonl.gz').read_bytes())
    assert sha256(body).hexdigest()==proof['raw']
    traces = list(map(json.loads,body.splitlines()))
    pos = 0
    examples = []
    for job, header in zip(index,proof['packets'],strict=True):
        path = data/'backward31/subscription'/job['campaign']/f"part-{job['part']}.jsonl"
        assert sha256(path.read_bytes().strip()).hexdigest()==header['sourceHash']
        receipt = read(path)
        items = receipt.get('output')
        if not items and receipt.get('raw'):
            text = receipt['raw']
            for e in header.get('receiptCorrections',[]):
                i = e['offset']
                if i==len(text) and e==dict(offset=i,**{'from':'','to':'}'}):
                    text+='}'
                    continue
                assert text[i]==e['from']=='>' and e['to'] in (':',':"')
                text=text[:i]+e['to']+text[i+1:]
            try: items = json.loads(text)['messages']
            except (ValueError,KeyError): items=[]
        for j,tag in enumerate(receipt['ids']):
            r=traces[pos]
            assert tag==r['id']==assignments[pos]['id'] and assignments[pos]['campaign']==job['campaign']
            pos+=1
            item = items[j] if items and j<len(items) else {}
            value = item.get('say','')
            user = value.split('|||')[0].strip()
            if r['accepted']: assert user == r['turns'][0]['say']
            first = ' '.join(re.findall(r"[\w’'-]+",user.casefold())[:2])
            examples.append(dict(id=tag,writer=receipt.get('model',job['campaign']),start=first,
                                 complete=' '.join(value.casefold().split()),accepted=r['accepted']))
    assert pos==proof['attempts']==len(traces)==len(assignments)
    assert sum(x['accepted'] for x in examples)==proof['verified']
    report=dict(replay=proof['raw'],assignments=digest(folder/'assignments.jsonl'),groups={})
    for writer in sorted({x['writer'] for x in examples}):
        group = report['groups'][writer]={}
        for name in ['authored','replayed']:
            rows=[x for x in examples if x['writer']==writer and (name=='authored' or x['accepted'])]
            openings=Counter(x['start'] for x in rows if x['start'])
            texts=Counter(x['complete'] for x in rows if x['complete'])
            group[name]=dict(assigned=len(rows),withWording=sum(texts.values()),distinct=len(texts),
                             firstTwoWords=len(openings),mostFrequent=openings.most_common(15))
            print(writer,name,len(rows),sum(texts.values()),len(texts),len(openings),openings.most_common(1))
    raw=''.join(json.dumps(x,ensure_ascii=False)+'\n' for x in examples).encode()
    dest=logs/campaign
    save(dest/'wording.jsonl.gz',gzip.compress(raw,mtime=0))
    report['wording']=sha256(raw).hexdigest()
    dump(dest/'wording.json',report)
if __name__=='__main__':check(sys.argv[1])
