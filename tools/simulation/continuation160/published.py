"""Independent count of initial diagram size, turn count and taught actions.
The fast path reads only the header of each wire, not its string value.
"""
from pathlib import Path
from collections import Counter
import json
import sys
import numpy as np

here = Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent))
from bindings141.labels import NODE, STATE, TURN, TYPE, SOURCE, ARROW, ADD, FIND, boundaries
from roles103.registry import digest, graded, lineage, read, runs, weights


def count(key, spec, prior):
    folder = runs/key
    header = read(folder/'input4.json')
    assert header['rows']==spec['rows'] and header['input']=='input4'
    assert header['trace']==spec['trace']==digest(folder/'input4.jsonl')
    packed=digest(folder/'input4.npz')
    if prior:
        assert packed==prior['packed']
        assert digest(folder/'input4.json')==prior['header']
    else:
        assert packed==spec['packed'] and digest(folder/'input4.json')==spec['metadata']
    with np.load(folder/'input4.npz',allow_pickle=False) as z:
        a={k:z[k] for k in ('atoms','sizes','gold','lens','wire','mask','dev') if k in z}
    enabled,_=graded(a,weights(key,spec))
    nonmasked=enabled & (a.get('mask',np.ones(len(enabled)))>0)
    ops=header['menu']['ops']
    starts,cuts=boundaries(a)
    lengths=a['sizes']
    first=np.cumsum(lengths)-lengths
    actual=np.flatnonzero(lengths>1)
    atoms=a['atoms']
    assert np.all(atoms[first[actual],0]==TYPE) and np.all(atoms[first[actual]+1,0]==SOURCE)
    cols=np.zeros((len(first),2),np.int8)
    cols[actual,0]=(atoms[first[actual],1]==NODE)&(atoms[first[actual]+1,1]==STATE)
    cols[actual,1]=atoms[first[actual],1]==TURN
    prefix=np.vstack([np.zeros((1,2),dtype=np.int32),np.cumsum(cols[a['wire']],axis=0,dtype=np.int32)])
    n,t=(prefix[starts+a['gold'][cuts[:-1],1]]-prefix[starts]).T
    assert len(n)==spec['rows']
    labels=a['gold'][:,2]
    values={}
    for k in [ADD,FIND,ARROW,'tool.profile-close']:
        values[k]=np.logical_or.reduceat((labels==ops.index(k))&nonmasked,cuts[:-1])
    o=Counter()
    for size,b in [('none',n==0),('one',n==1),('many',n>1)]:
        for name,m in [('history',t>1),('noHistory',t<=1)]:
            r=b&m
            g=size+'.'+name+'.'
            o[g+'rows']=int(r.sum())
            for op,v in values.items():
                o[g+op]=int((r&v).sum())
            o[g+'createsAndConnects']=int((r&values[ADD]&values[ARROW]).sum())
            o[g+'startsWithClose']=int((r & (labels[cuts[:-1]]==ops.index('tool.profile-close')) & nonmasked[cuts[:-1]]).sum())
    return {'packed':packed,'counts':o}


def main():
    previous=read(sys.argv[1])['packs']
    packs={}
    reports={}
    for stage in ['sketch127','repair112']:
        path=lineage/stage/'schedule.json'
        config=read(path)
        complete=Counter()
        for key,spec in config['sources'].items():
            if key not in packs:
                packs[key]=count(key,spec,previous.get(key,{}).get('pin'))
            if spec.get('packed'):
                assert packs[key]['packed']==spec['packed']
            complete.update(packs[key]['counts'])
        assert sum(n for k,n in complete.items() if k.endswith('.rows'))==config['rows']
        reports[stage]=dict(schedule=digest(path), counts=complete)
        print(stage,{k:v for k,v in complete.items() if k.startswith('one.history.')}, flush=True)
    with open(sys.argv[2],'x') as f:
        json.dump(dict(stages=reports,packs=packs,script=digest(__file__)),f,indent=2)
        f.write('\n')


if __name__=='__main__':
    main()
