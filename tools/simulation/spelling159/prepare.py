"""Join only the five verified sketch127 training shards, never a benchmark."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
import json
import subprocess
import sys

import numpy as np

here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from roles103.registry import digest,lineage,dump,runs,read,root
from nodes146 import targets
from edges143.contract import proofs
from edges143.prepare import dest

store=Path('/dev/shm/webmeet-spelling159')
schedule='c851906817202c3164a23b1f92e63ffc95b5c4407b1707ee84d62dcd2b815c57'


def directory(tag):
    assert tag.isalnum()
    return store/tag


def internal(parent):
    return int(sha256(parent.encode()).hexdigest(),16)%5==0


def observed(proc,orders,fp):
    rows=[]
    for k in range(0,len(orders),32):
        # Keep typed groups strictly separate from teacher names and calls.
        data=[[dict(value=p['value']) for p in order] for order in orders[k:k+32]]
        proc.stdin.write(json.dumps(data,ensure_ascii=False).encode()+b'\n')
        proc.stdin.flush()
        out=json.loads(proc.stdout.readline())
        assert list(map(len,out))==list(map(len,data))
        rows.extend(out)
    token=np.vstack((np.zeros((1,10)),np.asarray([p for seq in rows for p in seq])))
    flat=fp['occ']
    owner=np.repeat(np.arange(len(orders)),np.diff(fp['occ_ptr']))
    a,b=flat['a'].astype('i8'),flat['b'].astype('i8')
    length=np.array(list(map(len,orders)))
    take=np.stack((a-3,a-2,a-1,a,b-1,b,b+1,b+2),axis=1)
    windows=length[owner,None]
    yes=(take>=0)&(take<windows)
    position=np.where(yes,take+np.r_[1,np.cumsum(length)[:-1]+1][owner,None],0)
    def project(column):
        hashed=token[:,column].astype('u4')%8192+1
        hashed[0]=0
        return hashed[position].astype('i4')
    assert np.array_equal(project(0),flat['words'])
    return token[:,2:].astype('f4')[position].reshape(len(a),64),project(1)


def pack(proc,folder,name,entry,installed):
    file=runs/Path(name).name/'scene.jsonl'
    assert digest(file)==entry['accepted'] and digest(runs/name/'input4.npz')==entry['packed']
    info=read(dest/'a'/name/'proof.json')
    path=dest/'a'/name/'arrays.npz'
    assert digest(path)==info['cache']==installed['features']
    with np.load(path,allow_pickle=False) as raw:
        fp={k:raw[k] for k in ('step_ptr','dynamic_ptr','addr_ptr','addr','occ','occ_ptr')}
    with np.load(runs/name/'input4.npz',allow_pickle=False) as raw:
        assert not raw['dev'].any()
        gold=raw['gold']
    lab=targets.load(name,installed,fp,gold,info['cache'])
    steps=fp['step_ptr'][:-1]
    chosen=targets.select(lab,steps)
    assert chosen['safe'].all() and (chosen['num']>0).all()
    units=fp['addr']
    y=np.zeros(len(units),dtype='?')
    y[chosen['cells']]=True
    owner=np.repeat(np.arange(len(steps)),np.diff(fp['occ_ptr']))
    uid=fp['addr_ptr'][owner]+fp['occ']['index']
    count=np.bincount(uid,minlength=len(units))
    assert (count>0).all() and np.array_equal(np.diff(fp['addr_ptr']),chosen['n'])
    data=[json.loads(row) for row in file.open('rb')]
    assert len(data)==entry['rows']==len(steps)
    case=np.zeros(len(units),dtype='?')
    subset=[]
    for i,q in enumerate(data):
        assert q['split']=='train' and q['fold']=='train'
        start,end=fp['addr_ptr'][i:i+2]
        expected=[label['address'] for label in q['names']]
        assert sorted(expected)==sorted(map(int,units[start:end][y[start:end]]))
        assert expected[0]==units[int(start)+int(chosen['next_local'][i])]
        labels={v['address']:v['label'] for v in q['names']}
        for j in np.flatnonzero(y[start:end])+start:
            value=labels[units[j]]
            case[j]=value.lower()!=value
        subset.append(dict(id=q['id'],parent=q['parent'],test=internal(q['parent']),
            labels=[sha256(v['label'].encode()).hexdigest() for v in q['names']]))
    shape,folded=observed(proc,[q['sourceOrder'] for q in data],fp)
    output=folder/(Path(name).name+'.npz')
    with output.open('xb') as f:
        np.savez_compressed(f,addr=units,p=fp['addr_ptr'],q=fp['occ_ptr'],uid=uid,
                            geom=fp['occ']['x'],words=fp['occ']['words'].astype('i4'),shape=shape,folded=folded,
                            first=chosen['next_local'],y=y,count=chosen['num'],case=case,repeated=count>1)
    return dict(source=entry['accepted'],packed=entry['packed'],observations=info['cache'],targets=installed['cache'],
                generated=digest(output),file=output.name,units=len(units),mentions=len(uid),rows=subset)


def prepare(tag):
    folder=directory(tag)
    folder.mkdir(parents=True,exist_ok=False)
    source=lineage/'sketch127/schedule.json'
    assert digest(source)==schedule
    spec=read(source)['sources']
    installed=targets.index(proofs['titles'])
    packs={}
    files=[here/k for k in ('README.md','prepare.py','encode.mjs','appearance.mjs')]
    files+=[here.parent/k for k in ('nodes146/targets.py','edges143/contract.py','edges143/prepare.py')]
    with subprocess.Popen(['node',here/'encode.mjs'],stdin=subprocess.PIPE,stdout=subprocess.PIPE) as proc:
        try:
            for key in spec:
                if key.startswith('mass38/sketch127-'):
                    record=pack(proc,folder,key,spec[key],installed[key])
                    packs[key]=record
                    print(key,len(record['rows']),record['units'],flush=True)
        finally:
            proc.stdin.close()
        assert proc.wait()==0
    assert len(packs)==5
    rows=[r for p in packs.values() for r in p['rows']]
    assert len(rows)==len({r['id'] for r in rows})==6731
    assert sum(p['units'] for p in packs.values())==416805
    assert sum(len(r['labels']) for r in rows)==26466
    parts=[[r for r in rows if r['test']==k] for k in (False,True)]
    parents=[set(r['parent'] for r in p) for p in parts]
    labels=[set(v for r in p for v in r['labels']) for p in parts]
    assert not parents[0]&parents[1] and all(parents)
    summary=dict(rows=list(map(len,parts)),parents=list(map(len,parents)),distinctTitles=list(map(len,labels)),
                 sharedTitles=len(labels[0]&labels[1]),sharedTitleUses=sum(v in labels[0] for r in parts[1] for v in r['labels']))
    index=dict(schedule=schedule,titleProof=proofs['titles'],summary=summary,packs=packs,
               methods={str(f.relative_to(root)):digest(f) for f in files})
    dump(folder/'index.json',index)
    print(summary,digest(folder/'index.json'))


if __name__=='__main__':
    cli=ArgumentParser()
    cli.add_argument('tag')
    prepare(cli.parse_args().tag)
