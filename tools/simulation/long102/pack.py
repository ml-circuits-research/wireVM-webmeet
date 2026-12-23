"""Encode each verified patch and splice complete input4 rows into a fresh pack."""
from argparse import ArgumentParser
from collections import Counter
import json
import os
import subprocess
import sys

import numpy as np

from common import HERE, ROOT, RUNS, LOG, check, checksum, compact, digest, frozen, read, rows, write_json
from collect import MATCHED, STAGE, control


def load(folder):
    with np.load(folder/'input4.npz',allow_pickle=False) as data:
        m={k:data[k] for k in data.files}
    assert not m['dev'].any()
    return m


def boundaries(a):
    step=np.r_[0,np.flatnonzero(np.diff(a['gold'][:,0]))+1,len(a['gold'])]
    pos=np.r_[0,a['lens'].cumsum()]
    assert len(pos)==len(step) and pos[-1]==len(a['wire'])
    assert np.array_equal(a['gold'][step[:-1],0],np.arange(len(step)-1))
    assert np.array_equal(np.flatnonzero(a['gold'][:,2]==0),step[1:]-1)
    return step,pos


def splice(old,new,indices,n):
    """Move complete local symbol records. Preserve row order, masks and decision weights."""
    assert set(old)-{'mask'}==set(new) and not new['dev'].any()
    assert len(new['lens'])==len(indices) and sorted(set(indices))==indices
    before,words=boundaries(old)
    after,updated=boundaries(new)
    result={k:old[k].copy() for k in ('dev','memory','lens','gold')}
    if 'mask' in old:
        result['mask']=old['mask'].copy()
    places={p:i for i,p in enumerate(indices)}
    block=len(old['types'])
    refs=[]
    for i in range(len(old['lens'])):
        if i not in places:
            refs.append(old['wire'][words[i]:words[i+1]])
            continue
        j=places[i]
        a=slice(before[i],before[i+1])
        b=slice(after[j],after[j+1])
        assert np.array_equal(old['gold'][a,2],new['gold'][b,2]),('Different supervised program',i)
        if 'mask' in old:
            assert np.all(old['mask'][a]==1),'Unexpected masked edit'
        result['gold'][a,1:]=new['gold'][b,1:]
        result['memory'][i]=new['memory'][j]
        result['lens'][i]=new['lens'][j]
        selected=new['wire'][updated[j]:updated[j+1]]
        assert np.all(selected>n),'Patch points to a non-local symbol'
        refs.append(selected+block)
    refs=np.concatenate(refs)
    live=np.zeros(block+len(new['types']),dtype=bool)
    live[:n+1]=True
    live[refs]=True
    result['wire']=(live.cumsum()-1)[refs].astype(old['wire'].dtype)
    assert np.array_equal(np.flatnonzero(live)[result['wire']],refs)
    a,b=live[:block],live[block:]
    for key in ('types','sizes','vectors'):
        result[key]=np.concatenate([old[key][a],new[key][b]])
    for key in ('atoms','terms'):
        result[key]=np.concatenate([old[key][np.repeat(a,old['sizes'])],new[key][np.repeat(b,new['sizes'])]])
    av,bv=np.diff(old['offset']),np.diff(new['offset'])
    result['offset']=np.r_[0,np.concatenate([av[a],bv[b]]).cumsum()].astype(old['offset'].dtype)
    result['edges']=np.concatenate([old['edges'][np.repeat(a,av)],new['edges'][np.repeat(b,bv)]])
    assert result.keys()==old.keys() and result['offset'][-1]==len(result['edges'])
    assert result['sizes'].sum()==len(result['atoms'])==len(result['terms'])
    assert np.array_equal(result['gold'][:,[0,2]],old['gold'][:,[0,2]])
    assert np.array_equal(boundaries(result)[0],before)
    return result


def pins():
    return {str(path.relative_to(ROOT)):checksum(path) for path in
            (HERE/'pack.py',HERE/'collect.py',HERE/'common.py',HERE.parent/'fit31/prepare.py',
             HERE.parent/'fit31/encode.mjs',HERE.parent/'paths100/recorded.mjs',HERE.parent/'fit.py')}


def encode(scene,folder,lock):
    assert not os.environ.get('RELABEL54')
    os.environ.update(WEBMEET_ACK='1',WEBMEET_NOMINAL_SPANS='1',WEBMEET_ORDERED='1',
                      WEBMEET_COMPOSE_KNOWLEDGE='1',WEBMEET_COMMITTED_HISTORY='1',
                      WEBMEET_SEGMENTS='0',WEBMEET_CIRCUIT_REPLAY='0',WEBMEET_ENDPOINTS='0',
                      WEBMEET_TARGETS='0')
    assert 'WEBMEET_COMMITTED_HISTORY' in (HERE.parent/'fit31/encode.mjs').read_text()
    folder.mkdir(parents=True,exist_ok=False)
    write_json(folder/'overlap.json',lock)
    # Isolate the historic fit31 import tree. It installs models/common as the
    # common package, whereas this audit's helpers are a separate local file.
    command = ("import sys; from pathlib import Path; sys.path.insert(0,'tools/simulation'); "
               "from fit31.prepare import prepare; "
               "prepare('input4',Path(sys.argv[1]),Path(sys.argv[2]),joint=True)")
    subprocess.run([sys.executable,'-B','-c',command,str(scene),str(folder)],cwd=ROOT,check=True)


def verify(source,spec,folder,scene,metadata,patch,trace):
    assert metadata['accepted']==checksum(scene)==spec['accepted']
    assert metadata['encoder']==checksum(HERE.parent/'fit31/encode.mjs')
    assert metadata['trace']==checksum(folder/'input4.jsonl')
    menu=metadata['menu']
    classes=read(LOG/'coverage/classes.json')
    assert classes['dataset']==menu['dataset'] and len(classes['catalog'])==menu['constants']
    starts,offsets=boundaries(patch)
    counts=Counter()
    selected=[]
    for i,(idx,row,item) in enumerate(zip(spec['indices'],rows(scene),rows(folder/'input4.jsonl'),strict=True)):
        old=json.loads(trace[idx])
        assert row['id']==item['id'] and row['writer']==item['writer'] and row['parent']==item['parent']
        assert old.get('id',row['id'])==row['id']
        assert item['labels']==old['labels']==digest(row['calls'])
        assert item['context']==row['context'] and patch['memory'][i]==item['context']['world']
        assert item['input']==digest(row['syntax']) and item['before']==digest(row['scene'])
        assert item['after']==row['afterDigest'] and item['turns']==len(row['history'])
        assert not item.get('relabel') and not item['excluded'] and not item['candidates']
        block=patch['gold'][starts[i]:starts[i+1]]
        assert np.array_equal(block[:,1:],row['targets']),('Target mismatch',source,idx)
        assert [menu['ops'][op] for op in block[:,2]]==[v['type'] for v in row['calls']]+[None]
        local=patch['types'][patch['wire'][offsets[i]:offsets[i+1]]]
        n=menu['constants']
        for serial,limit,op,*arguments in block:
            assert serial==i and 0<=limit<=len(local)
            slots=menu['slots'][op]
            assert all(v==-1 for v in arguments[len(slots):])
            for j,arg in enumerate(arguments[:len(slots)]):
                assert 0<=arg<n+limit
                kind=classes['classes'].index(classes['catalog'][arg]['type']) if arg<n else local[arg-n]
                assert menu['domain'][op][j][kind],('Illegal typed pointer',source,idx,op,j,arg)
            counts[menu['ops'][op] or 'STOP']+=1
        selected.append(item)
    assert len(selected)==metadata['rows']==spec['rows']==counts['STOP']
    return counts,selected


def rebuild(work,dest,key,spec,entry,manifest,prior,check_only):
    scene=work/spec['stem']/'scene.jsonl'
    assert checksum(scene)==spec['accepted']
    folder=dest/spec['stem']
    patch=folder/'replacement'
    original=RUNS/key
    oldpath=original/'input4.npz'
    audit=prior[oldpath.relative_to(ROOT.parent).as_posix()]
    original_hash=checksum(oldpath)
    assert original_hash==audit==entry.get('packed',original_hash)
    trace=(original/'input4.jsonl').read_bytes().splitlines(keepends=True)
    old_meta=read(original/'input4.json')
    assert checksum(original/'input4.jsonl')==spec['control']==entry['trace']==old_meta['trace']
    assert entry['rows']==len(trace)
    lock=dict(alreadyFiltered=True,excludeParents=[],accepted=spec['accepted'],rows=spec['rows'],
              committedHistory=checksum(HERE.parent/'paths100/recorded.mjs'),reader=manifest['reader'],
              source=key,control=MATCHED,oldTrace=entry['trace'],collection=checksum(work/'collection.json'))
    if not (patch/'input4.json').exists():
        assert not check_only
        encode(scene,patch,lock)
    metadata=read(patch/'input4.json')
    assert read(patch/'overlap.json')==lock and metadata['overlap']==checksum(patch/'overlap.json')
    assert metadata['menu']==old_meta['menu'],('Changed menu',key)
    new=load(patch)
    counts,selected=verify(key,spec,patch,scene,metadata,new,trace)
    for idx,record in zip(spec['indices'],selected,strict=True):
        trace[idx]=(compact(record)+'\n').encode()
    merged=splice(load(original),new,spec['indices'],metadata['menu']['constants'])
    filename=folder/'input4.npz'
    if filename.exists():
        existing=load(folder)
        assert merged.keys()==existing.keys() and all(np.array_equal(merged[k],existing[k]) for k in merged)
    else:
        assert not check_only
        with filename.open('xb') as out:
            np.savez_compressed(out,**merged)
    if check_only:
        assert all((folder/f).is_file() for f in ('proof.json','input4.jsonl','input4.json'))
    token=frozen(folder/'input4.jsonl',b''.join(trace))
    meta=dict(menu=old_meta['menu'],input='input4',trace=token,rows=entry['rows'],
              source=key,sourceTrace=entry['trace'],patch=spec['accepted'],encoder=metadata['encoder'],
              refreshed=spec['rows'],decisions=len(merged['gold']))
    header=write_json(folder/'input4.json',meta)
    item={k:v for k,v in entry.items() if k in ('weights','weightFile','zone','writer','rows')}
    item.update(trace=token,metadata=header,packed=checksum(filename),original=key,replaced=spec['rows'])
    proof=dict(control=MATCHED,original=key,sourceTrace=entry['trace'],sourceArchive=original_hash,
               selection=lock['collection'],implementation=pins(),key=folder.relative_to(RUNS).as_posix(),
               entry=item,operations=counts,encoderArchive=checksum(patch/'input4.npz'),
               encoderTrace=metadata['trace'],encoderHeader=checksum(patch/'input4.json'))
    write_json(folder/'proof.json',proof)
    print(key,spec['rows'],'of',entry['rows'],'verified',token,flush=True)


def main():
    cli=ArgumentParser()
    cli.add_argument('folder')
    cli.add_argument('lane',type=int)
    cli.add_argument('lanes',type=int)
    cli.add_argument('--output',default='packs')
    cli.add_argument('--check',action='store_true')
    a=cli.parse_args()
    work=(ROOT/a.folder).resolve()
    dest=(work/a.output).resolve()
    assert 0<=a.lane<a.lanes and work.is_relative_to(RUNS/STAGE) and dest.is_relative_to(work)
    ref=control()
    lock=read(work/'collection.json')
    assert lock['control']==MATCHED and lock['script']==checksum(HERE/'collect.py')
    index=read(work.parent/'distribution.json',lock['index'])
    prior=read(work.parent/'sources.json',index['raw']['sources.json'])
    # Assign disjoint source packs by descending patch size for balanced CPU work.
    tasks=sorted(lock['shards'].items(),key=lambda t:(-t[1]['rows'],t[0]))
    for n,(key,spec) in enumerate(tasks):
        if n%a.lanes==a.lane:
            rebuild(work,dest,key,spec,ref['sources'][key],lock,prior,a.check)


if __name__=='__main__':
    main()
