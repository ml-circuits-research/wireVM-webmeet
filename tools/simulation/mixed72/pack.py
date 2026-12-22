"""Reproduce the actual prior question and its history before encoding each mixed row."""
import gzip
import hashlib
import importlib.util
import json
import os
import sys
from pathlib import Path

here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('basepack',here.parent/'mass38/pack.py')
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
root=base.ROOT
source=root.parent/'sop-llm-dataset/datasets/common/simulation/batches/mixed72'
writer,folder,method=sys.argv[1:4]
assert writer in ('opus','sol','sonnet','haiku','terra','luna')
assert method in ('infer','observe')
preview=sys.argv[4:]==['preview']
assert preview or len(sys.argv)==4
scratch=Path(folder).resolve()
key=f'mixed72-{method}-{writer}'+('-preview' if preview else '')
read=lambda p:json.loads(p.read_bytes())
sha=lambda data:hashlib.sha256(data).hexdigest()

def lines(p,expected=None):
    data=gzip.decompress(p.read_bytes())
    if expected:assert sha(data)==expected
    return list(map(json.loads,data.splitlines()))

def link(path,target):
    target.mkdir(exist_ok=True,parents=True)
    if not path.exists():path.symlink_to(target)
    assert path.resolve()==target

lock=read(source/'allocation.json')
plans={p['id']:p for p in lines(source/'plans.jsonl.gz',lock['sha256'])}
train={k:p for k,p in plans.items() if p['split']=='train'}
questions={q['id']:q for q in lock['questions']}
outcomes={p['id']:p for p in lines(scratch/'outcomes.jsonl.gz')}
assert set(plans)==set(outcomes)
if preview:
    path=scratch/'train'/(writer+'-0')
    report=read(path.with_suffix('.json'))
    rows=lines(path.with_suffix('.jsonl.gz'),report['raw'])
else:
    path=source/'train'/writer
    report=read(path.with_suffix('.json'))
    assert report['plans']==lock['sha256']
    rows=lines(path.with_suffix('.jsonl.gz'),report['raw'])
    missing=set(report.get('unavailable',[]))
    assert missing<=train.keys()
    assert len(rows)==len(train)-len(missing)and {r['parent'] for r in rows}==set(train)-missing
link(root/'runs'/key,scratch/key/'scene')
link(root/'runs/mass38'/key,scratch/key/'tensor')
data=root/'runs'/key/'scene.jsonl'
records=[]
for row in rows:
    p=train[row['parent']]
    if not row['accepted'] or p['profile']['method']!=method:continue
    assert row['method']==method and row['split']=='train'
    assert row['id']==p['id']+'-'+writer
    assert row['axis']==p['profile']['axis'] and row['context']['history']>0
    assert row['after']==outcomes[p['id']]['effect']==p['effect']
    opening=questions[row['axis']]['opening']
    assert opening['reply']==row['opening']['reply']
    assert opening['replySyntax']==row['opening']['replySyntax']
    assert opening['calls']==row['opening']['calls']
    history=dict(opening,scene=p['scene'],after=p['scene'],focus='',expectedStart=row['opening']['start'])
    record={k:row[k] for k in ('id','parent','split','writer','say','syntax','calls','reply','replySyntax')}
    record.update(history=[history],scene=p['scene'],focus='',after=outcomes[p['id']]['after'],
                  openingAxis=row['axis'],expectedStart=row['start'])
    records.append(record)
assert preview or len(records)==report['counts'][method]['accepted']
body=b''.join((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode() for r in records)
if not data.exists():
    with data.open('xb') as f:f.write(body)
assert data.read_bytes()==body
os.environ.update(WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1')
dest=root/'runs/mass38'/key
if not (dest/'input4.json').exists():base.run(key)
summary=read(dest/'input4.json')
assert summary['accepted']==base.digest(data) and summary['trace']==base.digest(dest/'input4.jsonl')
assert summary['rows']==summary['withHistory']==len(records)
assert summary['decisions']==sum(len(r['calls'])+1 for r in records)
print(key,summary['rows'],summary['decisions'],summary['trace'])
