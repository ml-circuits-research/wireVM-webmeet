"""Training-only audit. Count phrases without crediting or changing any prediction."""
from collections import Counter,defaultdict
from pathlib import Path
from hashlib import sha256
import json,gzip,re,sys
from schedule import logs,read,dump,save

root=Path(sys.argv[1])
manifest=read(logs/'coverage74/sources.json')
kinds=defaultdict(Counter)
words=defaultdict(lambda:defaultdict(Counter))
examples=[]
pattern=re.compile(r'\b(?:(?:one|a|1) (?:size|step) )?(?:larger|smaller|large|small|medium|tiny|huge|bigger|grow|shrink)\b',re.I)
for part in manifest['catalog']:
    body=gzip.decompress((root/part['name']).read_bytes())
    assert sha256(body).hexdigest()==part['raw']
    for r in map(json.loads,body.splitlines()):
        group='trunk59' if r['split']=='base' else 'composition60'
        size=[]
        for i,c in enumerate(r['calls']):
            a=c['args']
            if c['type']=='tool.draw-scale':key=a['direction'].removeprefix('p.')
            elif c['type']=='tool.draw-set' and a['property']=='p.size':key='named '+a['value'].removeprefix('literal.').lower()
            else:continue
            kinds[group][key]+=1
            size.append((i,key))
        if not size:continue
        tokens=pattern.findall(r['say'] or '')
        terms=[t.lower() for t in tokens]
        reason=terms[0] if len(terms)==1 else 'no size word' if not terms else 'several mentions'
        label=size[0][1] if len(size)==1 else 'several size calls'
        words[group][reason][label]+=1
        examples.append(dict(source=r['key'],index=r['i'],id=r['id'],size=size,wording=terms))
for group,distribution in words.items():
    print(group,kinds[group])
    for k in ('larger','one size larger','large','small','one size smaller','smaller','bigger','several mentions','no size word'):
        print(k,dict(distribution.get(k,{})))
raw=b''.join((json.dumps(e,separators=(',',':'))+'\n').encode() for e in examples)
save(logs/'coverage74/sizes.jsonl.gz',gzip.compress(raw,mtime=0))
dump(logs/'coverage74/sizes.json',dict(scope='Visible training rows with a positive drawing operation. The word count can include a name or a digression. No attribution for multiple mentions.',kinds=kinds,words=words,
       raw=sha256(raw).hexdigest(),rows=len(examples)))
