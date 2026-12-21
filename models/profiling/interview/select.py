"""Freeze interview splits and original non-interview controls. No sealed cases."""
from pathlib import Path
import random
import sys, json, runpy, os, contextlib, io
from collections import Counter
from hashlib import sha256
ROOT=Path(__file__).resolve().parents[3]
sys.path.insert(0,str(ROOT/'models/common/training'))
from data import training_groups,PIN
home=ROOT.parent/'sop-llm-dataset/datasets/profiling/interview-v1'
out=Path(sys.argv[1])
varied='--varied' in sys.argv
homes=[home]
if '--additional' in sys.argv:homes.append(home.parent/'interview-v4')
rng=random.Random(731)
out.mkdir(parents=True,exist_ok=False)
sys.argv=['pattern',os.devnull,os.devnull]
with contextlib.redirect_stdout(io.StringIO()):
    pattern=runpy.run_path(str(ROOT/'tools/pattern-overlap.py'))['pattern']
def digest(s):return sha256(s.encode()).hexdigest()
def load(path):
    for folder in homes:
        for f in sorted(folder.glob(path)):
            for row in f.read_text().splitlines():yield json.loads(row)

visitors=list(load('agent-*.jsonl'))
assert len({r['id'] for r in visitors})==len(visitors)
syntax={r['input']:r['syntax'] for r in load('syntax/*.jsonl')}
assert len(syntax)==sum(len(v['turns']) for v in visitors)
seen=set()
controls=[]
groups=Counter()
reservoir={}
for group in training_groups(['diagram','profiling','knowledge'],['train']):
    if group[0]['source'] in PIN['weak_labels']:continue
    for r in group:seen.add(pattern(r['text']))
    r=rng.choice(group) if varied else group[0]
    if r.get('example')=='context':continue
    cap='diagram' if 'tool.draw-' in r['calls'] else 'knowledge' if 'tool.knowledge-' in r['calls'] else 'fact'
    if not varied and groups[cap]>=64:continue
    groups[cap]+=1
    item=dict(source=r['source'],session=r['session'],turn=r['turn'],cap=cap,syntax=r['syntax'],input=digest(r['text']))
    if not varied:
        controls.append(item)
        continue
    pool=reservoir.setdefault(cap,[])
    if len(pool)<512:pool.append(item)
    else:
        j=rng.randrange(groups[cap])
        if j<len(pool):pool[j]=item
if varied:controls=[r for cap in sorted(reservoir) for r in reservoir[cap]]
for v in visitors:
    assert len(v['reference'])==54 and all(1<=x<=5 for x in v['reference'].values())
    for t in v['turns']:
        t['input']=digest(t['say'])
        t['syntax']=syntax[t['input']]
        if v['split']=='train':seen.add(pattern(t['say']))
# Keep failed readings in the raw corpus. Never splice a broken training conversation.
failed={v['id'] for v in visitors if any(not t['syntax'] for t in v['turns'])}
if failed:
    assert all(v['split']=='train' for v in visitors if v['id'] in failed)
    print('Excluded whole training visitors with invalid syntax:',sorted(failed))
    visitors=[v for v in visitors if v['id'] not in failed]
for v in visitors:
    for t in v['turns']:t['unseen']=pattern(t['say']) not in seen
for name,rows in [('controls',controls),('visitors',visitors)]:
    content=json.dumps(rows,separators=(',',':'))+'\n'
    (out/(name+'.json')).write_text(content)
    print(name,len(rows),digest(content))
print(groups,Counter((v['split'],t['unseen']) for v in visitors for t in v['turns']))
