"""Build exact teacher-forced packs after checking the live replay and train/development split."""
from collections import Counter
from hashlib import sha256
import gzip
import json
import os
from pathlib import Path
import sys,importlib.util
here=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('masspack',here.parent/'mass38/pack.py')
base=importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
root=base.ROOT
data=root.parent/'sop-llm-dataset/datasets/common/simulation/batches'
read=lambda p:json.loads(p.read_bytes())
def lines(p,key):
    raw=gzip.decompress(p.read_bytes())
    assert sha256(raw).hexdigest()==key,p
    return map(json.loads,raw.splitlines())

def collect(p,writer,board,mixed):
    assert p['accepted']
    assert p['parent']==(board['id'] if mixed else board['family'])
    assert board['split']=='train'
    if mixed:
        assert board['profile']['method']=='infer'
        assert p['openingAxis']==board['profile']['axis']
        assert len(p['turns'])==2
    else:
        assert len(p['turns'])==len(board['trail'])
        assert board['zone']==p['zone']
    scene=board['scene']
    past=[]
    if 'openingTurn' in p:
        t=p['openingTurn']
        assert p['opening']=='visitor' and t['verified'] and t['sourceOrder']
        assert t['focus']==t['nextFocus']==board['focus']
        assert [c['type'] for c in t['calls']]==['tool.profile-ask']
        assert t['reply'] and t['replySyntax']
        past.append(dict({k:t[k] for k in ('focus','say','syntax','sourceOrder','calls','reply','replySyntax')},
                         scene=scene,expectedStart=t['start'],after=scene,afterDigest=t['after']))
    extra={}
    if 'opening' in p:
        extra['opening']=p['opening']
        assert ('openingTurn' in p)==(p['opening']=='visitor')
        assert ('initialQuestion' in p)==(p['opening']=='assistant')
        if p['opening']=='assistant':extra['initialQuestion']=p['initialQuestion']
    for i,t in enumerate(p['turns']):
        first=i==0
        last=i==len(p['turns'])-1
        assert t['verified'] and t['sourceOrder'] and t['replySyntax']
        assert t['focus']==(board.get('focus','') if first else p['turns'][i-1]['nextFocus'])
        if not mixed:assert t['after']==board['trail'][i]['effect']
        if mixed and last:
            assert t['after']==board['effect']
            actions=[c['type'] for c in t['calls']]
            assert actions[:2]==['tool.profile-close','tool.profile-infer']
            assert actions[-1]=='tool.profile-ask'
            assert all(c.startswith('tool.draw-') for c in actions[2:-1])
        note={k:t[k] for k in ('focus','say','syntax','sourceOrder','calls','reply','replySyntax')}
        note.update(expectedStart=t['start'],scene=scene)
        # The repeated initial bank question is context only. Every new visitor turn
        # in B contributes its own targets, including a non-editing introduction.
        if not mixed or last:
            yield {**note,**extra,'afterDigest':t['after'],'history':past.copy(),'id':p['id']+'-'+writer+'-'+str(i),
                   'parent':p['parent'],'split':'train','openingAxis':p.get('openingAxis'),'writer':p['writer'],
                   'situation':p['id'],'zone':p['zone'],'isFinal':last,'exchange':t['exchange']}
        if not last:
            # The executor can reorder scene keys during a read. Check both the
            # original scene by value and the executor's exact bytes in encode.mjs.
            past.append(dict(note,after=scene,afterDigest=t['after']))
def save(path,rows):
    path.parent.mkdir(exist_ok=True,parents=True)
    body=b''.join((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode() for r in rows)
    if not path.exists():
        with path.open('xb') as f:f.write(body)
    assert path.read_bytes()==body
def build(folder,writer,zone,preview=False):
    mixed=zone=='A'
    assert (writer=='contrast')!=mixed
    top=data/('mixed72' if mixed else 'contrasts74')
    if not mixed and os.environ.get('WEBMEET_REVISION')=='77':top=top/'revision77'
    proof=read(top/'allocation.json')
    if mixed:
        count=read(top/'train'/(writer+'.json'))['counts']['infer']['n']
    else:count=proof['count']
    plans={p['id']:p for p in lines(top/'plans.jsonl.gz',proof['sha256']) if p['split']=='train'}
    steps=1 if preview else (count+99)//100
    raw,seen,selected,errors=[],set(),[],Counter()
    for i in range(steps):
        loc=folder/(writer+'-'+str(i))
        header=read(loc.with_suffix('.json'))
        assert header['plans']==proof['sha256']
        for p in lines(loc.with_suffix('.jsonl.gz'),header['raw']):
            assert p['id'] in plans and p['id'] not in seen
            seen.add(p['id'])
            if p['zone']!=zone:continue
            if not p['accepted']:
                errors[p['error'].split(':')[0].split('\n')[0]]+=1
                continue
            selected.append(p['id'])
            raw.extend(collect(p,writer,plans[p['id']],mixed))
    if not preview:
        assert len(seen)==count
        if not mixed:assert set(plans)==seen
    assert len(selected)==sum(r['isFinal'] for r in raw)
    slug='order74-'+zone+'-'+writer+('-preview' if preview else '')
    src=root/'runs'/slug/'scene.jsonl'
    save(src,raw)
    dest=root/'runs/mass38'/slug
    print(slug,'situations',len(selected),'turns',len(raw),'errors',dict(errors),flush=True)
    if not (dest/'input4.json').exists():base.run(slug)
    s=read(dest/'input4.json')
    assert s['accepted']==base.digest(src) and s['trace']==base.digest(dest/'input4.jsonl')
    excluded=set(read(dest/'overlap.json')['excludeParents'])
    keep=[r for r in raw if r['parent'] not in excluded]
    assert s['rows']==len(keep)
    assert s['withHistory']==sum(bool(r['history']) for r in keep)
    assert s['decisions']==sum(1+len(r['calls']) for r in keep)
    print(slug,'verified',s['rows'],s['decisions'],'overlaps',len(excluded),s['trace'])
if __name__=='__main__':
    os.environ.update(WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1',WEBMEET_ORDERED='1')
    assert not os.environ.get('RELABEL54')
    for z in sys.argv[3]:build(Path(sys.argv[1]),sys.argv[2],z,sys.argv[4:]==['preview'])
