"""Remove only new programmatic rows, keeping exactly the admitted Opus IDs."""
from pathlib import Path
from collections import Counter
import sys,json,subprocess,os
from prepare import here, root, lineage, save, sha, read
import numpy as np

work=Path(sys.argv[1]).resolve()
work.mkdir(exist_ok=True,parents=True)
schedule=read(lineage/'schedule.json')
packs={k:v for k,v in schedule['sources'].items() if not k.startswith('mass38/lookup41-')}
rows=[]
for key,info in schedule['sources'].items():
    if not key.startswith('mass38/lookup41-'):continue
    data=root/'runs'/Path(key).name/'scene.jsonl'
    for line in data.open('rb'):
        r=json.loads(line)
        if r['writer']=='claude-code-opus':
            assert r['accepted'] and r['split']=='train' and r['id'].endswith('-vopus')
            rows.append(line)
assert len(rows)==schedule['authors']['claude-code-opus']==9360
assert len({json.loads(x)['id'] for x in rows})==len(rows)
name='lookup41-authored'
source=work/name/'scene.jsonl'
save(source,b''.join(rows))
for folder,dest in [(root/'runs'/name,source.parent),(root/'runs/mass38'/name,work/('tensor-'+name))]:
    dest.mkdir(exist_ok=True)
    if not folder.exists():folder.symlink_to(dest,target_is_directory=True)
    assert folder.resolve()==dest
prefix=root/'runs/mass38'/name/'input4'
if not prefix.with_suffix('.json').exists():
    subprocess.run([sys.executable,'-Bu',here.parent/'mass38/pack.py',name],check=True,env={**os.environ,'WEBMEET_ACK':'1'})
overlap=read(prefix.parent/'overlap.json')
assert not overlap['excludeParents'] and overlap['accepted']==sha(source.read_bytes())
menu=read(lineage.parent/'product38/menu.json')
ops=[op['op'] for op in menu['operations']]
counts=Counter()
packs['mass38/'+name]={'rows':len(rows)}
for k,info in packs.items():
    p=root/'runs'/k/'input4'
    cfg=read(p.with_suffix('.json'))
    assert cfg['menu']['ops']==[None]+ops[1:]
    assert cfg['trace']==sha(p.with_suffix('.jsonl').read_bytes())
    assert info.get('trace',cfg['trace'])==cfg['trace']
    with np.load(p.with_suffix('.npz')) as z:
        assert not z['dev'].any() and len(z['lens'])==info['rows']
        gold=z['gold']
        labels=gold[z['mask']>0] if 'mask' in z.files else gold
        counts.update(ops[i] for i in labels[:,2])
        info.update(trace=cfg['trace'],decisions=len(gold))
summary=dict(sources=packs,rows=sum(t['rows'] for t in packs.values()),added=len(rows),source=sha(source.read_bytes()),
             menu=[dict(op=op,count=counts[op]) for op in ops],development=schedule['development'])
save(lineage/'authored.json',(json.dumps(summary,indent=2)+'\n').encode())
print(summary['rows'],len(rows),[op for op in ops if not counts[op]])
